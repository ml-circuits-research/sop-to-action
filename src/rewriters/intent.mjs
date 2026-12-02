import { requestedCount } from './text-tools.mjs';
import { executePlannedStep } from './artifact-flow.mjs';
import { loadOpCapabilities } from './planner.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { extractFeatures } from '../features/extract.mjs';
import { requestGraphFeatures, rewriteRequestGraph } from '../nlu/request-graph.mjs';
import { tokenizePlain } from './assimilate.mjs';

export const INTENT_PATTERNS_FILE = fileURLToPath(
  new URL('../../knowledge/rules/intent/patterns.sop', import.meta.url),
);
const INTENT_SCHEMA_FILE = fileURLToPath(
  new URL('../../schemas/w.s2a.intent.schema.sop', import.meta.url),
);

// `turn.question` kinds that mark "no formulated question": every turn gets a question wire, but
// these three only say the turn was social. They are what the smalltalk fallback is meant to catch.
const SOCIAL_Q_KINDS = new Set(['none', 'open_remark', 'greet', 'thanks']);

/**
 * Parse the intent detection data (knowledge/rules/intent/patterns.sop) into plain descriptors.
 * Strictly schema-validated against schemas/w.s2a.intent.schema.sop so a typo in the data fails
 * loudly at startup instead of silently detecting nothing.
 */
export function loadIntentPatterns({ filePath = INTENT_PATTERNS_FILE, schemaFiles = null } = {}) {
  if (!existsSync(filePath)) return [];
  const wires = parseSop(readFileSync(filePath, 'utf8'));
  const patterns = wires.filter((w) => w.type === 'intent.pattern');
  const schemas = schemaFiles || (existsSync(INTENT_SCHEMA_FILE) ? [INTENT_SCHEMA_FILE] : []);
  if (schemas.length && patterns.length) {
    const check = new SchemaValidator(schemas).validate(patterns);
    if (!check.ok) {
      throw new Error(`Invalid intent.pattern data in ${filePath}: ${JSON.stringify(check.violations.slice(0, 5))}`);
    }
  }
  return patterns.map((w) => ({
    id: w.id,
    name: attrFirst(w, 'name'),
    kind: attrFirst(w, 'kind'),
    whenCue: attrValues(w, 'when.cue').map(String),
    whenLocalCue: attrValues(w, 'when.local_cue').map(String),
    whenPrefix: attrValues(w, 'when.prefix').map(String),
    whenSyntax: attrValues(w, 'when.syntax').map(String),
    whenFeature: attrValues(w, 'when.feature').map(String),
    notCue: attrValues(w, 'not.cue').map(String),
    notLocalCue: attrValues(w, 'not.local_cue').map(String),
    notSyntax: attrValues(w, 'not.syntax').map(String),
    notFeature: attrValues(w, 'not.feature').map(String),
    args: Object.fromEntries(
      Object.keys(w.attrs || {})
        .filter((k) => k.startsWith('arg.'))
        .map((k) => [k, attrValues(w, k)[0]]),
    ),
    target: attrFirst(w, 'target', null),
    polarity: attrFirst(w, 'polarity', null),
    priority: Number(attrFirst(w, 'priority', 50)),
    fallback: attrFirst(w, 'fallback') === 'true',
    payload: attrFirst(w, 'payload') === 'true',
    directive: attrFirst(w, 'directive') === 'true',
  }));
}

function cueIndex(circuit) {
  return circuit.byType('lex.cue').map((w) => ({
    id: w.id,
    kind: attrFirst(w, 'kind', ''),
    value: attrFirst(w, 'value', '').toLowerCase(),
    token: attrFirst(w, 'token', '').toLowerCase(),
  }));
}

function syntaxIndex(circuit) {
  return {
    forms: new Set(circuit.byType('syntax.clause').map((c) => attrFirst(c, 'form', '')).filter(Boolean)),
    types: new Set(circuit.wires.map((w) => w.type)),
  };
}

function cueMatches(cue, cond) {
  const c = String(cond).toLowerCase();
  return cue.value === c || cue.token === c;
}

function matchSyntax(syntax, cond) {
  const c = String(cond);
  return syntax.forms.has(c) || syntax.types.has(c) || syntax.types.has(`syntax.${c}`);
}

function featureValues(features, key) {
  if (!features || !(key in features)) return null;
  const raw = features[key];
  return (Array.isArray(raw) ? raw : [raw]).map(String);
}

function matchFeature(features, cond) {
  const eq = String(cond).indexOf('=');
  if (eq <= 0) return false;
  const key = String(cond).slice(0, eq);
  const expected = String(cond).slice(eq + 1);
  const vals = featureValues(features, key);
  if (!vals) return false;
  if (expected === '*') return vals.some((v) => v !== 'none' && v !== 'false' && v !== '');
  return vals.includes(expected);
}

function knownEntities(circuit) {
  return circuit.byType('turn.entity').filter((e) => attrFirst(e, 'known') === 'true');
}

/** Resolve the `%name` payload placeholders documented in knowledge/rules/intent/patterns.sop. */
export function resolveIntentValue(value, { circuit, text = '', suffix = null, features = null } = {}) {
  if (typeof value !== 'string' || !value.startsWith('%')) return value;
  const ents = knownEntities(circuit);
  if (value.startsWith('%feature.')) return features?.[value.slice(9)] ?? null;
  if (value === '%text') return String(text ?? '').trim();
  if (value === '%suffix') return suffix;
  if (value === '%first_entity') return attrFirst(ents[0], 'name', '') || null;
  if (value === '%primary_entity') {
    const primary = ents.find((e) => attrFirst(e, 'role') === 'primary_target') || ents[0];
    return attrFirst(primary, 'name', '') || null;
  }
  if (value === '%clause_slot') {
    const slot = circuit.byType('lex.cue').find((w) => attrFirst(w, 'kind') === 'slot');
    return slot ? attrFirst(slot, 'value', '') : null;
  }
  if (value === '%q_kind') {
    // The first resolved question kind that actually asks something (the social/placeholder kinds
    // open_remark/greet/thanks are not questions).
    const kinds = circuit.byType('turn.question').map((q) => attrFirst(q, 'kind', ''));
    return kinds.find((k) => k && !SOCIAL_Q_KINDS.has(k)) || null;
  }
  return null;
}

// Quoted language and the body of an explicit text request are input data. Use the raw surface
// order of the remaining cue phrases because the syntax and nominal binders may reorder them.
function preferenceCueIndex(cues, patterns, text) {
  if (!text.trim()) return cues.map((cue) => ({ ...cue, position: -1, segment: 0 }));
  const unquoted = text.replace(/"[^"]*"|“[^”]*”|‘[^’]*’|(?<![\p{L}\p{N}])'[^']*'(?![\p{L}\p{N}])/gu, ' ');

  const index = (surface) => {
    let offset = 0;
    const hits = [];
    for (const [segment, clause] of surface.split(/[.!?;\n]|,\s*but\b/iu).entries()) {
      const normalized = ` ${tokenizePlain(clause).join(' ')} `;
      for (const cue of cues) {
        if (!cue.token) continue;
        const start = normalized.lastIndexOf(` ${cue.token} `);
        if (start >= 0) hits.push({ ...cue, segment, position: offset + start + cue.token.length });
      }
      offset += normalized.length;
    }
    return hits.sort((a, b) => b.position - a.position);
  };
  const payloadPatterns = patterns.filter((pattern) => pattern.payload);
  for (let colon = unquoted.indexOf(':'); colon >= 0; colon = unquoted.indexOf(':', colon + 1)) {
    const headerCues = index(unquoted.slice(0, colon));
    if (payloadPatterns.some((pattern) => pattern.whenCue.length
      && pattern.whenCue.every((cond) => headerCues.some((cue) => cueMatches(cue, cond))))) return headerCues;
  }
  return index(unquoted);
}

function extractIntentFeatures(circuit, ctx) {
  return {
    ...extractFeatures(circuit, ctx.session || {}),
    ...requestGraphFeatures(circuit),
  };
}

/**
 * Match patterns against bound cues, syntax shapes and extracted features. Preferences deduplicate
 * by key and scope and favor the latest matching cue. Other intents deduplicate by (kind, target).
 * `fallback` patterns participate only when nothing else matched.
 */
export function matchIntentPatterns({ circuit, ctx = {}, patterns = [], features = null } = {}) {
  const feats = features || extractIntentFeatures(circuit, ctx);
  const cues = cueIndex(circuit);
  const syntax = syntaxIndex(circuit);
  const preferenceCues = preferenceCueIndex(cues, patterns, String(ctx.text ?? ''));

  // Returns `null` when the pattern's conditions do not hold, otherwise the trigger descriptor.
  // Patterns whose conditions are pure syntax/feature (no when.cue) have no trigger wire id, so the
  // result must not be inferred from the cue hit: `triggerId` stays null and the match still counts.
  const evaluate = (pattern) => {
    let suffix = null;
    const directive = pattern.args['arg.pref'] || pattern.directive;
    const eligibleCues = directive ? preferenceCues : cues;
    if (pattern.whenPrefix?.length) {
      const text = String(ctx.text ?? '').trim();
      const lower = text.toLowerCase();
      const prefix = pattern.whenPrefix.find((value) => {
        const next = text[value.length];
        return lower.startsWith(value.toLowerCase()) && next && (next === ':' || !next.trim());
      });
      if (!prefix) return null;
      suffix = text.slice(prefix.length).trimStart();
      if (suffix.startsWith(':')) suffix = suffix.slice(1).trimStart();
      if (!suffix) return null;
    }
    const cueHits = [];
    const localConditionsHold = (cue) => {
      const localMatch = (cond) => eligibleCues.some((other) => (
        other.segment === cue.segment && cueMatches(other, cond)
      ));
      return (pattern.whenLocalCue || []).every(localMatch) && !(pattern.notLocalCue || []).some(localMatch);
    };
    for (const [index, cond] of pattern.whenCue.entries()) {
      const hit = eligibleCues.find((cue) => cueMatches(cue, cond) && (index > 0 || localConditionsHold(cue)));
      if (!hit) return null;
      cueHits.push(hit);
    }
    for (const cond of pattern.whenSyntax) {
      if (!matchSyntax(syntax, cond)) return null;
    }
    for (const cond of pattern.whenFeature) {
      if (!matchFeature(feats, cond)) return null;
    }
    for (const cond of pattern.notCue) {
      if (eligibleCues.some((cue) => cueMatches(cue, cond))) return null;
    }
    for (const cond of pattern.notSyntax) {
      if (matchSyntax(syntax, cond)) return null;
    }
    for (const cond of pattern.notFeature) {
      if (matchFeature(feats, cond)) return null;
    }
    return {
      triggerId: cueHits[0]?.id || null,
      position: cueHits[0]?.position ?? -1,
      suffix,
    };
  };

  const ordered = [...patterns].sort((a, b) => b.priority - a.priority);
  const matched = [];
  for (const pattern of ordered) {
    if (pattern.fallback) continue;
    const hit = evaluate(pattern);
    if (!hit) continue;
    if (pattern.whenPrefix?.length) {
      // The suffix belongs to the explicit command, including words that would be cues on their own.
      matched.splice(0, matched.length, { pattern, ...hit });
      break;
    }
    matched.push({ pattern, ...hit });
  }
  if (!matched.length) {
    for (const pattern of ordered) {
      if (!pattern.fallback) continue;
      const hit = evaluate(pattern);
      if (hit) matched.push({ pattern, ...hit });
    }
  }

  const winners = new Map();
  for (const { pattern, triggerId, position, suffix } of matched) {
    const target = resolveIntentValue(pattern.target, { circuit, text: ctx.text, features: feats });
    const preference = pattern.args['arg.pref'];
    const key = preference
      ? `pref|${preference}|${pattern.args['arg.scope'] || 'session'}`
      : `${pattern.kind}|${target || ''}`;
    const prior = winners.get(key);
    if (prior && (!preference || prior.position >= position)) continue;
    winners.set(key, { pattern, triggerId, target, suffix, position });
  }
  return [...winners.values()]
    .sort((a, b) => b.pattern.priority - a.pattern.priority)
    .map(({ pattern, triggerId, target, suffix }) => ({ pattern, triggerId, target, suffix }));
}

/**
 * A `turn.intent` wire's stable identity across re-derivation: the kind, the trigger cue and the
 * target (plus any payload it carries). Two passes that derive the same intent produce the same
 * key, so the wire keeps its id and the wires referring to it stay resolvable.
 */
function intentIdentity(attrs = {}) {
  const one = (key) => {
    const raw = attrs[key];
    if (raw === undefined || raw === null) return '';
    const first = Array.isArray(raw) ? raw[0] : raw;
    return Array.isArray(raw) ? String(attrValues({ attrs }, key)[0] ?? '') : String(first);
  };
  const payload = Object.keys(attrs)
    .filter((k) => !['kind', 'target', 'source', 'polarity'].includes(k))
    .sort()
    .map((k) => `${k}=${one(k)}`);
  return [one('kind'), one('target'), one('source'), ...payload].join('|');
}

/**
 * op `interpret.intent` — the generic intent interpreter.
 * Emits one `turn.intent` wire per matched pattern, in priority order, replacing any intents a
 * previous wave derived from the same circuit (the wires are always derived, never authored).
 * Zero per-kind logic: everything comes from knowledge/rules/intent/patterns.sop.
 *
 * The refresh is ID-STABLE: an intent the new pass derives again (same kind, trigger and target)
 * keeps the wire id it already had, so `plan.goal.intents` / `plan.step.serves_intent` references
 * written earlier in the turn still resolve after the host refreshes the intents post-strategy.
 */
export function opInterpretIntent({ circuit, ctx = {}, wave, patterns = null }) {
  rewriteRequestGraph(circuit, ctx, wave);
  const loaded = patterns || ctx.intentPatterns || loadIntentPatterns();
  const features = extractIntentFeatures(circuit, ctx);
  const text = String(ctx.text ?? '');
  const colon = text.indexOf(':');
  const header = colon < 0 ? text : text.slice(0, colon);
  features.requested_text_count = requestedCount(header) || '';
  const winners = matchIntentPatterns({ circuit, ctx, patterns: loaded, features });

  const priorWires = circuit.byType('turn.intent');
  const prior = priorWires.map((w) => w.id);
  if (prior.length) circuit.applyPatch({ retract: prior }, { viaOp: 'interpret.intent', wave });
  const reusable = new Map();
  for (const w of priorWires) {
    const key = intentIdentity(w.attrs);
    if (!reusable.has(key)) reusable.set(key, w.id);
  }

  const added = [];
  for (const { pattern, triggerId, target, suffix } of winners) {
    const polarity = pattern.polarity
      || (features.has_negation === 'true' ? 'neg' : undefined);
    const attrs = {
      kind: pattern.kind,
      target: target || undefined,
      polarity,
      source: triggerId || undefined,
    };
    for (const [key, raw] of Object.entries(pattern.args)) {
      const value = resolveIntentValue(raw, { circuit, text: ctx.text, suffix, features });
      if (value === null || value === undefined || value === '') continue;
      attrs[key] = value;
    }
    const id = reusable.get(intentIdentity(attrs)) || circuit.nextId('ti');
    const targetRole = String(target || '').includes(' ') ? { target: 'string' } : {};
    added.push(circuit.makeWire(id, 'turn.intent', attrs, targetRole));
  }

  if (added.length || prior.length) {
    circuit.applyPatch({ add: added }, { viaOp: 'interpret.intent', wave });
  }
  const labels = added.map((w) => {
    const pref = attrFirst(w, 'arg.pref');
    return pref ? `${attrFirst(w, 'kind')}:${pref}` : attrFirst(w, 'kind');
  });
  return { summary: `intents=[${labels.join(', ') || 'none'}]`, intents: added };
}

/**
 * op `intent.dispatch` — run the tools the turn's PLAN names, and nothing else.
 *
 * The plan is the only place a route is chosen (docs/design/m8-plan-first.md, phase C): a request
 * initializes a goal, the goal emits a capability-tagged skeleton, the skeleton expands against the
 * op catalog and each expanded step carries the NAME of the op that provides it. This op executes
 * those steps, so no strategy has to know that "proofread this" means `text.proofread` and no
 * detection data has to name a tool. Intent kinds map to plans in
 * knowledge/rules/plan/goal-maps.sop; they never name ops themselves.
 *
 * A step whose `cap` names no registry op is not dispatched: it is either still unexpanded (a
 * strategy's own refine loop owns it) or blocked, and a blocked step's finding is the honest gap a
 * later wave already published.
 *
 * Each step runs once by identity. Consecutive steps may use the same capability on
 * different inputs.
 */
export function opIntentDispatch({ circuit, ctx = {}, wave }) {
  const dispatched = [];
  const ops = (ctx.opCapabilities || loadOpCapabilities()).ops;
  const goal = circuit.byType('plan.goal')[0];
  const goalSteps = new Set(attrValues(goal, 'steps').map((id) => String(id).replace(/^\$/, '')));
  const steps = circuit.byType('plan.step')
    .filter((s) => {
      let current = s;
      const visited = new Set();
      while (goal && current && !visited.has(current.id)) {
        if (goalSteps.has(current.id)) return true;
        visited.add(current.id);
        current = circuit.get(attrFirst(current, 'parent'));
      }
      return !goal;
    })
    .filter((s) => ['identified', 'executable', 'pending'].includes(attrFirst(s, 'status', 'pending')))
    .sort((a, b) => Number(attrFirst(a, 'order', 99)) - Number(attrFirst(b, 'order', 99)));
  let pending = steps;
  while (pending.length) {
    const waiting = [];
    for (const step of pending) {
      const cap = attrFirst(step, 'cap');
      const declaration = ops.find((decl) => decl.name === cap);
      const result = executePlannedStep({ circuit, ctx, wave, step, declaration });
      if (result.executed) dispatched.push(cap);
      else if (result.waiting) waiting.push(step);
    }
    if (waiting.length === pending.length) break;
    pending = waiting;
  }
  return {
    summary: dispatched.length ? `dispatched ${dispatched.join(', ')}` : 'no planned tool to dispatch',
    dispatched,
  };
}
