/**
 * Bounded per-turn working-set prefetch (docs/design/attention.md).
 *
 * The knowledge catalog is loaded lazily: a shard enters the circuit only when a token of the turn
 * happens to name a wire in it. That is why a paraphrase with zero lexical overlap reaches an empty
 * attention window — nothing related was ever loaded, so nothing related can be retrieved.
 *
 * This module loads the *bounded* working set a turn is about BEFORE any strategy solves it:
 *
 *   (a) entity profiles of the turn's intent targets and of the session focus (user-origin only),
 *       via `VsaIndex.topEntitiesForTokens`;
 *   (b) one-hop expansion over the non-hub kind/parent edges of those entities
 *       (`is_a`, `kind`, `class`, `instance_of`, `part_of`), skipping tokens whose catalog fan-out
 *       exceeds `prefetch_hub_fanout`;
 *   (c) the LSH top-k entities of the turn's whole token vector.
 *
 * Every candidate must reach `prefetch_min_cos`, and the result is capped at `prefetch_top_k`, so
 * the working set is bounded by policy data, never by the size of the knowledge base.
 *
 * Determinism: the same turn against the same index always yields the same (shardId, wireId) list —
 * no clock, no randomness, every collection sorted before it is read. The only side effect is
 * `catalog.loadShard(shardId)`; a second call therefore returns the same entries with an empty
 * `loadedNow` (the shards are already resident).
 *
 * Degradation: without a VSA index (or without the policy) this is a no-op returning null, and the
 * turn behaves exactly as it did before M3.
 */

import { attrFirst, attrValues } from '../core/sop.mjs';
import { contentTokens } from '../vsa/hdc.mjs';

/** Intent target scopes that carry no facts: a meta-self turn never needs a working set. */
export const META_SCOPES = new Set(['meta_self']);

/** Pseudo targets that name the conversation participants, not a knowledge entity. */
export const PSEUDO_TARGETS = new Set(['user', 'assistant', 'bot', 'system', 'agent', 'you', 'me', 's2a']);

/** One-hop edges that place an entity in its kind/parent hierarchy (never a topical neighbour). */
export const KIND_ATTRS = ['is_a', 'kind', 'kind_of', 'class', 'category', 'instance_of', 'part_of'];

/** Where a working-set entry came from; lower is stronger. */
const SOURCE_RANK = { intent: 0, focus: 1, lsh: 2, expanded: 3 };

function sortedUnique(values) {
  return [...new Set(values.filter(Boolean))].sort();
}

function roundCos(value) {
  return Math.round(value * 1000) / 1000;
}

/** Empty result used for a bypassed turn; `active=false` is the whole signal callers need. */
function bypass(reason) {
  return {
    active: false,
    reason,
    tokens: [],
    targets: [],
    focus: [],
    entries: [],
    shardIds: [],
    loadedNow: [],
    params: null,
  };
}

/**
 * Prefetch the bounded working set for one turn.
 *
 * @param {object} input
 * @param {object} input.circuit    the turn circuit (reads `turn.intent` wires)
 * @param {object} [input.ctx]      the turn context (`text`, `session`)
 * @param {object} [input.catalog]  KnowledgeCatalog (defaults to `ctx.catalog`)
 * @param {object} [input.vsa]      VsaIndex (defaults to the catalog's attached index)
 * @param {object} [input.policy]   SaliencePolicy (defaults to `catalog.salience`)
 * @param {object} [input.session]  session (defaults to `ctx.session`)
 * @returns {{active:boolean,reason:string|null,tokens:string[],targets:string[],focus:string[],
 *            entries:Array<{entity:string,shardId:string,wireId:string,cos:number,source:string}>,
 *            shardIds:string[],loadedNow:string[],params:object|null}|null}
 */
export function prefetchWorkingSet({ circuit, ctx = {}, catalog = null, vsa = null, policy = null, session = null } = {}) {
  const cat = catalog || ctx.catalog || null;
  const index = vsa || (cat ? cat.vsa : null) || null;
  const pol = policy || (cat ? cat.salience : null) || null;
  if (!cat || !index || index.absent || !pol || !circuit) return null;

  const intentWires = circuit.byType('turn.intent');
  const kinds = sortedUnique(intentWires.map((w) => attrFirst(w, 'kind')));
  const scopes = intentWires.map((w) => attrFirst(w, 'target_scope', null) || attrFirst(w, 'arg.target_scope', null));
  if (scopes.some((scope) => META_SCOPES.has(scope))) return bypass('meta_self');
  if (kinds.length && kinds.every((kind) => kind === 'instruct')) return bypass('instruct_only');
  // A social/command turn is answered without facts (salience.rule allow_retrieval=false).
  if (!pol.allowsRetrieval(kinds)) return bypass('retrieval_disallowed');

  const fusion = pol.vsaFusion(null);
  const topK = Math.max(0, Number(fusion.prefetchTopK) || 0);
  const minCos = Number(fusion.prefetchMinCos) || 0;
  const lshLimit = Math.max(1, Math.min(topK || 1, Number(fusion.prefetchLshLimit) || 1));
  const hubFanout = Math.max(0, Number(fusion.prefetchHubFanout) || 0);
  if (!topK) return bypass('disabled');

  const targets = sortedUnique(intentWires.flatMap((w) => attrValues(w, 'target').map((t) => String(t).trim())))
    .filter((name) => !PSEUDO_TARGETS.has(name.toLowerCase()));
  const sessionObj = session || ctx.session || {};
  // Session focus is user-origin by construction (only strategies and the QUD layer write it, and
  // they write entities the user's turns introduced); participant pseudo targets are dropped so a
  // greeting can never pull the agent's own name into the working set.
  const focus = sortedUnique((sessionObj.focus || []).map((n) => String(n).trim()))
    .filter((name) => !PSEUDO_TARGETS.has(name.toLowerCase()))
    .slice(0, 3);

  const turnTokens = sortedUnique([...contentTokens(ctx.text || ''), ...contentTokens(targets.join(' '))]);

  const picked = new Map();
  const consider = (entity, cos, source) => {
    const key = String(entity ?? '').trim().toLowerCase();
    if (!key || !Number.isFinite(cos) || cos < minCos) return;
    const prev = picked.get(key);
    if (!prev || SOURCE_RANK[source] < SOURCE_RANK[prev.source]
      || (SOURCE_RANK[source] === SOURCE_RANK[prev.source] && cos > prev.cos)) {
      picked.set(key, { entity: key, cos, source });
    }
  };
  const entityRows = (tokens) => index.topEntitiesForTokens(tokens, lshLimit, minCos) || [];

  // (a) the intent targets and the session focus, one entity-profile lookup each.
  for (const name of targets) {
    const seeds = contentTokens(name);
    if (!seeds.length) continue;
    for (const row of entityRows(seeds)) consider(row.entity, row.cos, 'intent');
  }
  for (const name of focus) {
    const seeds = contentTokens(name);
    if (!seeds.length) continue;
    for (const row of entityRows(seeds)) consider(row.entity, row.cos, 'focus');
  }

  // (b) one-hop expansion over the kind/parent edges of what is already picked.
  const seedNames = [...picked.values()]
    .sort((a, b) => (SOURCE_RANK[a.source] - SOURCE_RANK[b.source]) || (b.cos - a.cos) || (a.entity < b.entity ? -1 : 1))
    .map((row) => row.entity);
  for (const name of seedNames) {
    const ent = cat.lookup(name);
    if (!ent || !ent.attrs) continue;
    const parentCos = picked.get(name)?.cos ?? null;
    if (parentCos === null) continue;
    const linked = [];
    for (const attr of KIND_ATTRS) {
      for (const value of cat.getAttr(ent, attr) || []) linked.push(String(value).trim());
    }
    for (const neighbour of sortedUnique(linked)) {
      const key = neighbour.toLowerCase();
      if (picked.has(key)) continue;
      if (cat.countTokenFrequency(neighbour) > hubFanout) continue; // hub kind: skip, it expands to everything
      // Relevance flows from the parent: the child of a relevant entity is as relevant as its parent.
      consider(key, parentCos, 'expanded');
    }
  }

  // (c) LSH top-k of the whole turn vector.
  if (turnTokens.length) {
    for (const row of entityRows(turnTokens)) consider(row.entity, row.cos, 'lsh');
  }

  const selected = [...picked.values()]
    .sort((a, b) => (SOURCE_RANK[a.source] - SOURCE_RANK[b.source]) || (b.cos - a.cos) || (a.entity < b.entity ? -1 : 1))
    .slice(0, topK);

  const residentBefore = new Set(cat.loadedShards || []);
  const entries = [];
  for (const row of selected) {
    const place = resolveEntityPlace(cat, row.entity);
    if (!place) continue;
    entries.push({ entity: row.entity, shardId: place.shardId, wireId: place.wireId, cos: roundCos(row.cos), source: row.source });
  }

  const shardIds = sortedUnique(entries.map((entry) => entry.shardId));
  // `loadedNow` reports the shards that became resident during THIS call; a resolution step that
  // already pulled a shard in (cat.lookup loads the shards of the token it resolves) is reported too,
  // so the field always answers "what did this prefetch add to the catalog?".
  for (const shardId of shardIds) {
    if (typeof cat.loadShard === 'function') cat.loadShard(shardId);
  }
  const resident = cat.loadedShards instanceof Set ? cat.loadedShards : null;
  const loadedNow = resident ? shardIds.filter((shardId) => resident.has(shardId) && !residentBefore.has(shardId)) : [];

  return {
    active: true,
    reason: null,
    tokens: turnTokens,
    targets,
    focus,
    entries,
    shardIds,
    loadedNow,
    params: { topK, minCos, lshLimit, hubFanout },
  };
}

/**
 * Where an entity lives in the catalog: the first `(shardId, wireId)` of its attribute profile in
 * sorted order, so the working set is reproducible. Returns null for an entity the catalog cannot
 * place (a semantic hit with no loadable shard).
 */
function resolveEntityPlace(cat, name) {
  let ent = cat.lookup(name);
  if (!ent && typeof cat.ensureWordLoaded === 'function') {
    cat.ensureWordLoaded(name);
    ent = cat.lookup(name);
  }
  if (!ent) return null;
  const places = [];
  if (ent.attrs) {
    for (const [, bucket] of ent.attrs) {
      for (const entry of bucket) {
        if (entry?.shard) places.push({ shardId: entry.shard, wireId: String(entry.wireId || '') });
      }
    }
  }
  if (!places.length) {
    const shards = sortedUnique([...(ent.shards || [])]);
    if (!shards.length) return null;
    return { shardId: shards[0], wireId: '' };
  }
  places.sort((a, b) => (a.shardId < b.shardId ? -1 : a.shardId > b.shardId ? 1 : 0)
    || (a.wireId < b.wireId ? -1 : a.wireId > b.wireId ? 1 : 0));
  return places[0];
}

/**
 * Idempotent per-turn hook: compute the working set once and memoize it on the turn context, so
 * every caller (the host turn loop and the shared grounding pipeline) sees the same list.
 * Returns null without an index — the no-op path.
 *
 * @param {object} circuit
 * @param {object} ctx the turn context (`catalog`, `session`, `text`, `workingSet`)
 * @param {object} [options] forwarded to prefetchWorkingSet (vsa, policy)
 */
export function ensureWorkingSet(circuit, ctx, options = {}) {
  if (!ctx) return null;
  if (ctx.workingSet !== undefined) return ctx.workingSet;
  if (!ctx.catalog || !ctx.catalog.vsa) return null;
  ctx.workingSet = prefetchWorkingSet({ circuit, ctx, catalog: ctx.catalog, ...options });
  return ctx.workingSet;
}

/** The entity names of a working set, in rank order (for a two-stage activator or a report). */
export function workingSetEntities(workingSet) {
  if (!workingSet || !workingSet.active) return [];
  return workingSet.entries.map((entry) => entry.entity);
}

export default prefetchWorkingSet;
