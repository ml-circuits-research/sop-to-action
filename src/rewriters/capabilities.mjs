import { fileURLToPath } from 'node:url';
import { verifyProofTree } from '../core/proof-checker.mjs';
import { attrFirst } from '../core/sop.mjs';
import {
  activateTwoStageSubgraph,
  runHornClosure,
  stripDot,
} from '../strategies/shared-grounding.mjs';
import { processEpisodicAndQud, tryResolveQudTurn } from './episodic-qud.mjs';
import { intentAnswersTurn, recentPatternIds, renderPolicyMove } from './transforms.mjs';

/**
 * Strategy CAPABILITIES as reusable ops (docs/design/agy-chattool-design-review.md §2).
 *
 * These are the two places where a strategy does real reasoning work that another strategy wants
 * too. Keeping them in the registry (declared in knowledge/tools/ops.sop) means the capability
 * belongs to the tool catalog, not to the strategy that happens to call it first: a decision-table
 * rule can invoke `horn.closure` exactly like the horn strategy does.
 *
 * Both ops publish DATA wires (`solve.finding`) only — no text. Realization stays with chat.reply.
 */

const HORN_FILE = fileURLToPath(new URL('../../knowledge/rules/horn-regression/rules.sop', import.meta.url));

function emitFinding(circuit, wave, viaOp, attrs) {
  const wire = circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: attrs.kind,
    entity: attrs.entity || undefined,
    other: attrs.other || undefined,
    attr: attrs.attr || undefined,
    val: attrs.val !== undefined ? String(attrs.val) : undefined,
    text: attrs.text,
    source_shard: attrs.source_shard,
    source_wire: attrs.source_wire || undefined,
    interest: attrs.interest || undefined,
  }, {
    kind: 'atom',
    entity: 'atom',
    other: 'atom',
    attr: 'atom',
    val: 'string',
    text: 'string',
    source_shard: 'string',
    source_wire: 'atom',
    interest: 'atom',
  });
  circuit.applyPatch({ add: [wire] }, { viaOp, wave });
  return wire;
}

/**
 * `episodic.qud` — resolve the turn against the session's Question-Under-Discussion state
 * (ordinal follow-ups, "the second one", a WSD repair). A resolved turn is published as a
 * `solve.finding` and the caller skips its retrieval.
 */
export function opEpisodicQud({ circuit, ctx, wave }) {
  const early = tryResolveQudTurn({ text: ctx.text, circuit, ctx });
  if (!early) return { summary: 'no qud resolution', resolved: false };
  emitFinding(circuit, wave, 'episodic.qud', {
    kind: early.kind || 'direct_fact',
    entity: early.entity,
    attr: early.attr,
    val: early.val,
    text: early.text,
    source_shard: early.sourceShard || 'utility:episodic',
    interest: '6.50',
  });
  return { summary: `qud resolved (${early.kind || 'direct_fact'})`, resolved: true, kind: early.kind || 'direct_fact' };
}

/**
 * `episodic.teach` — compile the turn's episodic content (a taught rule, a stated fact, a
 * multi-sentence paragraph) into verified session state and publish what it established as
 * `solve.finding` wires. Exact solvers run first, so a solved turn is never re-taught.
 */
export async function opEpisodicTeach({ circuit, ctx, wave }) {
  if (circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'direct_fact')) {
    return { summary: 'already answered by an exact solver', handled: false, findings: 0 };
  }
  // A turn its own intent answers carries no content to compile: `answers_turn` in
  // knowledge/rules/discourse/constraints.sop names those turns (praise/thanks/critique), so a
  // praise is acknowledged instead of recorded as a fact.
  if (intentAnswersTurn({ circuit })) {
    return { summary: 'answered by its intent', handled: false, findings: 0 };
  }
  const res = await processEpisodicAndQud({ text: ctx.text, circuit, ctx });
  if (!res?.handled || !res.findings?.length) {
    return { summary: 'nothing episodic to teach', handled: false, findings: 0 };
  }
  for (const f of res.findings) {
    emitFinding(circuit, wave, 'episodic.teach', {
      kind: f.kind || 'direct_fact',
      entity: f.entity,
      attr: f.attr,
      val: f.val,
      text: f.text,
      source_shard: f.sourceShard || 'utility:episodic',
      interest: '6.50',
    });
  }
  return {
    summary: `episodic ${res.mode || 'fact'}: ${res.findings.length} finding(s)`,
    handled: true,
    mode: res.mode || 'episodic_qud',
    findings: res.findings.length,
  };
}

const lower = (v) => String(v ?? '').toLowerCase();

/** The entities this turn is focused on: the subgraph's primaries plus its named turn entities. */
function focusKeys(circuit, subgraph) {
  const keys = new Set();
  for (const e of subgraph?.primaryEntities || []) {
    if (e?.displayName) keys.add(lower(e.displayName));
  }
  for (const w of circuit.byType('turn.entity')) {
    const name = attrFirst(w, 'name', '');
    if (name) keys.add(lower(name));
  }
  return keys;
}

/** The `entity|text` pairs the session already delivered (any key: a fact, a horn link, a bridge). */
function saidPairs(session) {
  return new Set((session?.said || []).map((s) => `${lower(s.entity)}|${s.val}`));
}

/**
 * `horn.closure` — positive Horn closure over knowledge/rules/horn-regression/rules.sop, every
 * derivation checked by the independent proof checker, published as `entailed_link` findings
 * (entity/other/attr=rule id, text=the derived sentence).
 *
 * Arguments (the tool's public interface — a caller picks the derivation set it can answer with):
 *   files      horn rule files (default knowledge/rules/horn-regression/rules.sop)
 *   subgraph   an already-computed activateTwoStageSubgraph result (else it is recomputed)
 *   fanoutCap  subgraph fan-out used when no subgraph is handed in
 *   turnOnly   publish only the derivations that touch this turn's focused entities
 *   skipSaid   drop the derivations the session already delivered
 */
export function opHornClosure({ circuit, ctx, wave, args = {} }) {
  const files = args.files ? [].concat(args.files) : [HORN_FILE];
  const subgraph = args.subgraph
    || activateTwoStageSubgraph(circuit, ctx.catalog, ctx.session, {
      fanoutCap: Number(args.fanoutCap ?? 28),
    });
  const existing = new Set(circuit.byType('solve.finding')
    .filter((f) => attrFirst(f, 'kind') === 'entailed_link')
    .map((f) => `${attrFirst(f, 'entity')}|${attrFirst(f, 'attr')}|${attrFirst(f, 'text')}`));
  const focus = args.turnOnly ? focusKeys(circuit, subgraph) : null;
  const said = args.skipSaid ? saidPairs(ctx.session) : null;

  const res = runHornClosure(subgraph.allEntities, files, verifyProofTree);
  const published = [];
  for (const d of res.derivations) {
    if (focus && !focus.has(lower(d.entity)) && !focus.has(lower(d.other))) continue;
    if (said && said.has(`${lower(d.entity)}|${d.text}`)) continue;
    const key = `${d.entity}|${d.ruleId}|${d.text}`;
    if (existing.has(key)) continue;
    existing.add(key);
    emitFinding(circuit, wave, 'horn.closure', {
      kind: 'entailed_link',
      entity: d.entity,
      other: d.other,
      attr: d.ruleId,
      val: d.text,
      text: d.text,
      source_shard: 'horn:closure',
      interest: '5.50',
    });
    published.push(d);
  }
  return {
    summary: `horn closure: ${published.length} new entailed link(s) (${res.verification.verifiedCount} verified)`,
    derivations: published,
    verifiedCount: res.verification.verifiedCount,
    allValid: res.verification.allValid,
  };
}

/**
 * `horn.goal_regression` — the Goal-Regression step of the horn-regression pipeline as a tool:
 * every communicative obligation the turn's findings imply becomes a `plan.step` (cap
 * `horn.<obligation>`, status done) under one `plan.goal`. Obligations are DATA (the table
 * below); the reply text is not this op's business — chat.reply says it.
 */
const HORN_OBLIGATIONS = [
  { obligation: 'ack_claim', kinds: ['remembered'] },
  { obligation: 'declare_unknown', kinds: ['unknown_entity'], tag: 'UNKNOWN' },
  { obligation: 'declare_missing_slot', kinds: ['missing_attribute'], tag: 'UNKNOWN_SLOT' },
  { obligation: 'deliver_direct_answer', answer: true, tag: 'DIRECT' },
  { obligation: 'emit_verified_entailment', kinds: ['entailed_link'], tag: 'ENTAILED' },
  { obligation: 'anchor_open_discussion', whenSilent: true },
];

/** Finding kinds that own their own discourse move and are never the turn's direct answer. */
const NOT_ANSWER_KINDS = new Set([
  'remembered',
  'unknown_entity',
  'missing_attribute',
  'serendipity',
  'memory_bridge',
  'bridge_fact',
  'entailed_link',
  'graph_neighbor',
  'anchor',
  'clarify',
  'confirmation',
  'social_ack',
  'decline',
  'decline_command',
  'proofread_edit',
  'rewrite_change',
]);

/** The invariants Goal Regression must never violate (carried into the turn trace). */
const HORN_FORBIDDEN = ['no_ungrounded_speculation', 'no_filler_when_unknown'];

export function opHornGoalRegression({ circuit, ctx, wave, args = {} }) {
  const findings = circuit.byType('solve.finding')
    .filter((f) => String(attrFirst(f, 'text', '')).trim());
  const kindNames = findings.map((f) => attrFirst(f, 'kind', ''));
  const answers = findings.filter((f) => !NOT_ANSWER_KINDS.has(attrFirst(f, 'kind', '')));

  const fired = [];
  for (const row of HORN_OBLIGATIONS) {
    const count = row.whenSilent
      ? (answers.length || kindNames.includes('unknown_entity') || kindNames.includes('missing_attribute') ? 0 : 1)
      : (row.answer ? answers.length : kindNames.filter((k) => row.kinds.includes(k)).length);
    if (count > 0) fired.push({ ...row, count });
  }
  if (!fired.length) {
    return { summary: 'no communicative obligation', obligations: [], tags: [], forbidden: [...HORN_FORBIDDEN] };
  }

  const steps = fired.map((row, idx) => circuit.makeWire(circuit.nextId('ps'), 'plan.step', {
    cap: `horn.${row.obligation}`,
    order: String(idx + 1),
    level: 'primitive',
    status: 'done',
    by_rule: row.obligation,
    reason: `${row.count} finding(s) discharge ${row.obligation}`,
  }, {
    cap: 'atom', order: 'integer', level: 'atom', status: 'atom', by_rule: 'atom', reason: 'string',
  }));

  const goal = circuit.byType('plan.goal')[0];
  const goalWire = goal || circuit.makeWire('goal1', 'plan.goal', {
    mode: String(args.mode || 'open_remark'),
    status: 'ready',
    steps: steps.map((s) => `$${s.id}`),
  }, { mode: 'atom', status: 'atom', steps: 'ref' });

  const add = goal ? steps : [...steps, goalWire];
  circuit.applyPatch({ add }, { viaOp: 'horn.goal_regression', wave });
  if (goal) circuit.rewriteWire(goal.id, { steps: steps.map((s) => `$${s.id}`) }, { replace: false, wave });

  return {
    summary: `goal regression: ${fired.length} obligation(s) (${fired.map((r) => r.obligation).join(', ')})`,
    obligations: fired.map((r) => r.obligation),
    tags: fired.map((r) => r.tag).filter(Boolean),
    forbidden: [...HORN_FORBIDDEN],
  };
}

/**
 * `beam.refine` — the refinement step the branch-searching strategies need: from the activated
 * subgraph publish one undelivered `graph_neighbor` insight fact and one `memory_bridge` back to a
 * remembered interest of the user. Both are DATA (`solve.finding`); the phrasing is the discourse
 * patterns' business, so a caller only says which moves carry them.
 *
 * Arguments (a caller takes only the material its plan has moves for):
 *   subgraph   an already-computed activateTwoStageSubgraph result (else it is recomputed)
 *   fanoutCap  subgraph fan-out used when no subgraph is handed in
 *   neighbor   false to publish no graph_neighbor fact (default true)
 *   bridge     false to publish no memory_bridge (default true; memory.bridge is the richer
 *              bridge tool when the caller wants only bridges)
 */
const NEIGHBOR_ATTRS = ['causal_fact', 'colour_why', 'about', 'detail_fact', 'lead_fact'];
const BRIDGE_ATTRS = ['lead_fact', 'about', 'colour_why'];

export function opBeamRefine({ circuit, ctx, wave, args = {} }) {
  const { catalog, session } = ctx;
  if (!catalog) return { summary: 'no catalog to refine over' };
  const subgraph = args.subgraph
    || activateTwoStageSubgraph(circuit, catalog, session, { fanoutCap: Number(args.fanoutCap ?? 28) });
  const primaryTexts = circuit.byType('solve.finding')
    .filter((f) => {
      const kind = attrFirst(f, 'kind', '');
      return Boolean(kind) && !NOT_ANSWER_KINDS.has(kind) && String(attrFirst(f, 'text', '')).trim();
    })
    .map((f) => lower(attrFirst(f, 'text', '')));
  const said = saidPairs(session);
  const alreadyAnswered = (val) => primaryTexts.some((t) => t.includes(lower(val).slice(0, 24)));

  const wantNeighbor = args.neighbor !== false;
  const wantBridge = args.bridge !== false;

  let neighbor = null;
  for (const ent of (wantNeighbor ? [...subgraph.primaryEntities, ...subgraph.neighborEntities] : [])) {
    for (const attr of NEIGHBOR_ATTRS) {
      const val = catalog.getAttr(ent, attr)[0];
      if (!val) continue;
      if (said.has(`${lower(ent.displayName)}|${lower(val)}`)) continue;
      if (alreadyAnswered(val)) continue;
      const text = stripDot(val);
      emitFinding(circuit, wave, 'beam.refine', {
        kind: 'graph_neighbor',
        entity: ent.displayName,
        attr,
        val,
        text,
        source_shard: [...ent.shards][0] || 'activated',
        interest: '4.0',
      });
      neighbor = { entity: ent.displayName, attr, text };
      break;
    }
    if (neighbor) break;
  }

  let bridge = null;
  for (const like of (wantBridge ? session.memory?.likes || [] : [])) {
    if (subgraph.primaryEntities.some((e) => e.key === lower(like))) continue;
    const likeEnt = catalog.lookup(like);
    if (!likeEnt) continue;
    const fact = BRIDGE_ATTRS.map((attr) => catalog.getAttr(likeEnt, attr)[0]).find(Boolean);
    if (!fact) continue;
    if (said.has(`${lower(likeEnt.displayName)}|${lower(fact)}`)) continue;
    emitFinding(circuit, wave, 'beam.refine', {
      kind: 'memory_bridge',
      entity: likeEnt.displayName,
      other: likeEnt.displayName,
      attr: 'bridge',
      val: fact,
      text: stripDot(fact),
      source_shard: [...likeEnt.shards][0] || 'memory',
    });
    bridge = { entity: likeEnt.displayName, text: stripDot(fact) };
    break;
  }

  return {
    summary: `beam refinement: ${neighbor ? 1 : 0} neighbour, ${bridge ? 1 : 0} memory bridge`,
    neighbor,
    bridge,
  };
}

/**
 * `solve.abstain` — the honest abstention of a resolved turn that has nothing verified to say.
 *
 * The text is a discourse.pattern (`move=honest_abstain`), so it rotates and follows the tone
 * preference like every other move; the op only turns it into DATA (`unknown_entity` finding),
 * which is what the reply op's honest moves carry. It never fires when the circuits already have
 * answer material — an abstention is the last resort of a resolved question, not a way to close a
 * conversational turn (the tolerance stance: `pref.answer_first` in knowledge/preferences/style.sop).
 */
export function opSolveAbstain({ circuit, ctx, wave }) {
  const hasMaterial = circuit.byType('solve.finding')
    .some((f) => ['unknown_entity', 'missing_attribute', 'clarify'].includes(attrFirst(f, 'kind', ''))
      || String(attrFirst(f, 'text', '')).trim());
  if (hasMaterial) return { summary: 'answer material present', abstained: false };
  const rendered = renderPolicyMove({
    realizer: ctx.realizer || null,
    move: 'honest_abstain',
    rng: ctx.rng || null,
    used: recentPatternIds(ctx.session || {}, 6),
    tone: ctx.prefs?.get ? ctx.prefs.get('tone', null) : null,
  });
  if (!rendered) return { summary: 'no abstain pattern', abstained: false };
  emitFinding(circuit, wave, 'solve.abstain', {
    kind: 'unknown_entity',
    attr: 'abstain',
    text: rendered.text,
    source_shard: 'discourse:policy',
    source_wire: `discourse:${rendered.patternId}`,
  });
  return { summary: `abstained (${rendered.patternId})`, abstained: true };
}
