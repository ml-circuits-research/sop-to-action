import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { splitSentencesClean } from '../nlu/reader.mjs';

export const REFINEMENT_RULES_FILE = fileURLToPath(
  new URL('../../knowledge/rules/plan/refinement.sop', import.meta.url),
);
const BLACKBOARD_SCHEMA_FILE = fileURLToPath(
  new URL('../../schemas/w.s2a.blackboard.schema.sop', import.meta.url),
);

/**
 * Explicit planner and recursive replanner operations over the Blackboard (`plan.goal`, `plan.step`, `plan.rewrite`).
 */
/**
 * Explicit planner step emission. `arg.level`/`arg.status`/`arg.serves_intent` let a decision-table
 * rule emit a REFINABLE subgoal (`level=subgoal status=identified`, see op `plan.refine_next`)
 * instead of a queued executable step; the defaults keep every existing rule unchanged.
 */
export function opPlanEmitStep({ circuit, args, wave, ruleName }) {
  const cap = args.cap;
  const order = Number(args.order ?? 1);
  if (!cap) return { summary: 'no cap' };

  const existing = circuit.byType('plan.step').some((s) => attrFirst(s, 'cap') === cap && attrFirst(s, 'status') !== 'cancelled');
  if (existing) return { summary: `step ${cap} already present` };

  const rawServes = args.serves_intent ? String(args.serves_intent) : null;
  const servesIntent = rawServes ? (rawServes.startsWith('$') ? rawServes.slice(1) : rawServes) : null;

  const stepWire = circuit.makeWire(circuit.nextId('ps'), 'plan.step', {
    cap,
    order: String(order),
    status: args.status || 'pending',
    level: args.level,
    depth: args.depth,
    parent: args.parent,
    serves_intent: servesIntent ? `$${servesIntent}` : undefined,
    by_rule: ruleName,
  }, {
    cap: 'atom',
    order: 'atom',
    status: 'atom',
    level: 'atom',
    depth: 'atom',
    parent: 'ref',
    serves_intent: 'ref',
    by_rule: 'atom',
  });

  circuit.applyPatch({ add: [stepWire] }, { viaOp: 'plan.emit_step', viaRule: ruleName, wave });
  return { summary: `emit ${cap} (order=${order}${args.level ? `, ${args.level}` : ''})` };
}

export function opPlanFinalizeInitial({ circuit, wave }) {
  const steps = circuit.byType('plan.step');
  const q = circuit.byType('turn.question')[0];
  const mode = q ? attrFirst(q, 'kind', 'open_remark') : 'open_remark';

  const goalWire = circuit.makeWire('pg1', 'plan.goal', {
    mode,
    status: 'solving',
    steps: steps.map((s) => `$${s.id}`),
  }, { mode: 'atom', status: 'atom', steps: 'ref' });

  circuit.applyPatch({ add: [goalWire] }, { viaOp: 'plan.finalize_initial', wave });
  return { summary: `goal=${mode} with ${steps.length} steps` };
}

export async function opPlanExecuteNextStep({ circuit, ctx, wave }) {
  // `executable` is the refined state (plan.refine_next): the step names a real op and its
  // children/subgoals are all refined, so it runs exactly like a queued `pending` step.
  const pending = circuit
    .byType('plan.step')
    .filter((s) => ['pending', 'executable'].includes(attrFirst(s, 'status')))
    .sort((a, b) => Number(attrFirst(a, 'order', 99)) - Number(attrFirst(b, 'order', 99)));

  if (!pending.length) return { summary: 'no pending steps' };

  const step = pending[0];
  const cap = attrFirst(step, 'cap');
  const fn = ctx.rewriters[cap];
  if (!fn) {
    circuit.rewriteWire(step.id, { status: ['failed'], reason: [`"missing_cap_${cap}"`] }, { replace: false, wave });
    return { summary: `failed missing cap ${cap}` };
  }

  const res = await fn({ circuit, args: {}, ctx, wave, stepWire: step });
  circuit.rewriteWire(step.id, { status: ['done'] }, { replace: false, wave });
  return { summary: `${cap} -> ${res?.summary || 'done'}` };
}

export function opMetaReplan({ circuit, args, wave, ruleName }) {
  const reason = args.reason || 'adaptive_rewrite';
  const cap = args.cap;
  const metaWire = circuit.byType('turn.meta')[0];

  // Guard against duplicate rewrites with the same reason
  if (circuit.byType('plan.rewrite').some((r) => attrFirst(r, 'reason') === reason)) {
    if (metaWire) circuit.rewriteWire(metaWire.id, { replan_done: ['true'] }, { replace: false, wave });
    return { summary: `skip duplicate replan(${reason})` };
  }

  const added = [];

  if (reason === 'unknown_entity') {
    // Cancel speculative open_chat steps if present and force honest_unknown
    for (const s of circuit.byType('plan.step')) {
      if (attrFirst(s, 'cap') === 'solve.open_chat' && attrFirst(s, 'status') === 'done') {
        circuit.rewriteWire(s.id, { status: ['superseded'] }, { replace: false, wave });
      }
    }
  }

  const rewriteWire = circuit.makeWire(circuit.nextId('rw'), 'plan.rewrite', {
    reason,
    new_cap: cap,
    by_rule: ruleName,
  }, { reason: 'atom', new_cap: 'atom', by_rule: 'atom' });
  added.push(rewriteWire);

  if (cap) {
    const already = circuit.byType('plan.step').some((s) => attrFirst(s, 'cap') === cap && attrFirst(s, 'status') === 'pending');
    if (!already) {
      const nextOrder = circuit.byType('plan.step').length + 1;
      added.push(circuit.makeWire(circuit.nextId('ps'), 'plan.step', {
        cap,
        order: String(nextOrder),
        status: 'pending',
        via_rewrite: `$${rewriteWire.id}`,
      }, { cap: 'atom', order: 'atom', status: 'atom', via_rewrite: 'ref' }));
    }
  }

  // Mark replan_done on terminal replan rewrites so we don't loop infinitely on the same condition,
  // while still allowing subsequent replan rules on the next pass if needed.
  if (reason === 'memory_serendipity_bridge' || reason === 'unknown_entity') {
    if (metaWire) circuit.rewriteWire(metaWire.id, { replan_done: ['true'] }, { replace: false, wave });
  }

  circuit.applyPatch({ add: added }, { viaOp: 'meta.replan', viaRule: ruleName, wave });
  return { summary: `replan(${reason}) -> +${cap}` };
}

export function opPlanMarkReplanDone({ circuit, wave }) {
  const metaWire = circuit.byType('turn.meta')[0];
  if (metaWire) {
    circuit.rewriteWire(metaWire.id, { replan_done: ['true'] }, { replace: false, wave });
  }
  return { summary: 'replan_done=true' };
}

// =============================================================================
// PLAN REFINEMENT: constraint resolution + hierarchical step refinement
// (docs/design/plan-refinement-agy.md, knowledge/rules/plan/refinement.sop)
// =============================================================================

// Constraint layers, weakest first: the ONE precedence order of the project.
// `task_low`/`task` are the same data layer at two strengths (constraint.policy
// beats_session=false sits below the session, true sits above it) and both report
// source_layer=task; the request layer is a turn-scoped turn.intent.
const LAYER_RANK = { default: 10, global: 20, task_low: 30, session: 40, task: 50, request: 60 };
const LAYER_LABEL = { task_low: 'task' };

// What "relax this cap" means per key: the unconstrained ceiling a relaxed key falls back to.
const CONSTRAINT_CEILINGS = { max_sentences: 12, min_sentences: 1, max_items: 12, refine_budget: 8, max_depth: 4 };

const DEFAULT_REFINE_BUDGET = 8;
const DEFAULT_MAX_DEPTH = 4;

function hasWhitespace(s) {
  for (const ch of s) if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') return true;
  return false;
}

function isAtomSafe(s) {
  if (!s.length || hasWhitespace(s)) return false;
  if (['$', '?', '@', '#'].includes(s[0])) return false;
  return !s.includes('"') && !s.includes('\\');
}

/** The SOP token kind a decoded constraint value must be written with. */
function valKind(v) {
  const s = String(v);
  if (s === 'true' || s === 'false') return 'boolean';
  if (s !== '' && Number.isFinite(Number(s))) return 'number';
  return isAtomSafe(s) ? 'atom' : 'string';
}

const policyDescriptor = (w) => ({
  id: w.id,
  name: attrFirst(w, 'name'),
  intents: attrValues(w, 'for_intent').map(String),
  key: attrFirst(w, 'key'),
  val: attrFirst(w, 'val'),
  mode: attrFirst(w, 'mode', 'prefer'),
  beatsSession: attrFirst(w, 'beats_session', 'false') === 'true',
  priority: Number(attrFirst(w, 'priority', 50)),
});

const refineRuleDescriptor = (w) => {
  const f = {};
  const not = {};
  const min = {};
  const max = {};
  const args = {};
  for (const key of Object.keys(w.attrs || {})) {
    const vals = attrValues(w, key);
    if (key.startsWith('f.')) f[key.slice(2)] = vals;
    else if (key.startsWith('not.')) not[key.slice(4)] = vals;
    else if (key.startsWith('min.')) min[key.slice(4)] = Number(vals[0]);
    else if (key.startsWith('max.')) max[key.slice(4)] = Number(vals[0]);
    else if (key.startsWith('arg.')) args[key.slice(4)] = vals;
  }
  const caps = attrValues(w, 'emit.cap').map(String);
  const levels = attrValues(w, 'emit.level').map(String);
  const orders = attrValues(w, 'emit.order').map(String);
  return {
    id: w.id,
    name: attrFirst(w, 'name'),
    method: attrFirst(w, 'method', attrFirst(w, 'name')),
    forCap: attrValues(w, 'for_cap').map(String),
    forIntent: attrValues(w, 'for_intent').map(String),
    forLevel: attrValues(w, 'for_level').map(String),
    f,
    not,
    min,
    max,
    args,
    emits: caps.map((cap, i) => ({ cap, level: levels[i] || levels[0] || null, order: Number(orders[i] || orders[0] || i + 1) })),
  };
};

const refinementCache = new Map();

/**
 * Parse the plan refinement data (knowledge/rules/plan/refinement.sop) into plain descriptors:
 * `constraint.policy` wires (task-layer preferences) and `refine.rule` wires (how a
 * non-executable step refines). Strictly schema-validated against the blackboard schema so a typo
 * in the data fails loudly instead of silently refining nothing.
 */
export function loadRefinementData({ filePath = REFINEMENT_RULES_FILE, schemaFiles = null, cache = true } = {}) {
  const cacheKey = `${filePath}|${(schemaFiles || []).join(',')}`;
  if (cache && refinementCache.has(cacheKey)) return refinementCache.get(cacheKey);
  if (!existsSync(filePath)) return { policies: [], rules: [] };
  const wires = parseSop(readFileSync(filePath, 'utf8'));
  const policyWires = wires.filter((w) => w.type === 'constraint.policy');
  const ruleWires = wires.filter((w) => w.type === 'refine.rule');
  const schemas = schemaFiles || (existsSync(BLACKBOARD_SCHEMA_FILE) ? [BLACKBOARD_SCHEMA_FILE] : []);
  if (schemas.length && policyWires.length + ruleWires.length) {
    const check = new SchemaValidator(schemas).validate([...policyWires, ...ruleWires], { strictUnknownTypes: true });
    if (!check.ok) {
      throw new Error(`Invalid plan refinement data in ${filePath}: ${JSON.stringify(check.violations.slice(0, 5))}`);
    }
  }
  const data = { policies: policyWires.map(policyDescriptor), rules: ruleWires.map(refineRuleDescriptor) };
  if (cache) refinementCache.set(cacheKey, data);
  return data;
}

/** Does a refine rule's matcher hold for these refine features? (dt.rule matcher semantics) */
function refineRuleMatches(rule, features, { cap, level }) {
  if (rule.forCap.length) {
    const hit = rule.forCap.some((pat) => (pat.endsWith('*') ? String(cap).startsWith(pat.slice(0, -1)) : String(cap) === pat));
    if (!hit) return false;
  }
  if (rule.forIntent.length) {
    const kinds = (Array.isArray(features.intent) ? features.intent : [features.intent]).map(String);
    if (!rule.forIntent.some((k) => kinds.includes(k))) return false;
  }
  if (rule.forLevel.length && !rule.forLevel.includes(String(level))) return false;
  for (const [k, expected] of Object.entries(rule.f)) {
    if (expected.includes('*')) continue;
    const actual = features[k];
    const actualArr = (Array.isArray(actual) ? actual : [actual]).map(String);
    if (!expected.some((v) => actualArr.includes(String(v)))) return false;
  }
  for (const [k, forbidden] of Object.entries(rule.not)) {
    const actual = features[k];
    const actualArr = (Array.isArray(actual) ? actual : [actual]).map(String);
    if (forbidden.some((v) => actualArr.includes(String(v)))) return false;
  }
  for (const [k, bound] of Object.entries(rule.min)) {
    const val = Number(features[k]);
    if (Number.isNaN(val) || val < bound) return false;
  }
  for (const [k, bound] of Object.entries(rule.max)) {
    const val = Number(features[k]);
    if (Number.isNaN(val) || val > bound) return false;
  }
  return true;
}

/** How many sentences the request carries as payload (text.span source wires, else the turn text). */
function payloadSentenceCount(circuit, text) {
  const spans = circuit.byType('text.span').filter((w) => attrFirst(w, 'role') === 'source');
  if (spans.length) return spans.length;
  const raw = String(text ?? '');
  const colon = raw.indexOf(':');
  const payload = colon >= 0 ? raw.slice(colon + 1) : raw;
  if (!payload.trim()) return 0;
  return splitSentencesClean(payload).length;
}

/** The refine features a rule matches on (documented in knowledge/rules/plan/refinement.sop). */
export function refineFeatures(circuit, ctx, step, { refineBudget = DEFAULT_REFINE_BUDGET, maxDepth = DEFAULT_MAX_DEPTH } = {}) {
  const served = circuit.get(attrFirst(step, 'serves_intent', ''));
  const kinds = [...new Set(circuit.byType('turn.intent').map((w) => attrFirst(w, 'kind')).filter(Boolean))];
  return {
    cap: attrFirst(step, 'cap', ''),
    level: attrFirst(step, 'level', 'subgoal'),
    intent: served ? [attrFirst(served, 'kind', 'none')] : (kinds.length ? kinds : ['none']),
    depth: Number(attrFirst(step, 'depth', 0)),
    children: attrValues(step, 'children').length,
    payload_sentences: payloadSentenceCount(circuit, ctx?.text),
    refine_budget: refineBudget,
    max_depth: maxDepth,
    finding_count: circuit.byType('solve.finding').length,
    pending_steps: circuit.byType('plan.step').filter((s) => attrFirst(s, 'status') === 'pending').length,
  };
}

/**
 * op `plan.resolve_constraints` — the ONE precedence implementation
 * (default < global < task(beats_session=false) < session < task(beats_session=true) < request).
 *
 * Reads the `constraint.policy` data (knowledge/rules/plan/refinement.sop), the global
 * `agent.pref` store, the session prefs and the turn-scoped `turn.intent` payloads, then writes
 * one `constraint.resolved` wire per key with its provenance (`source_layer`, `overrode`,
 * `via_policy`/`via_intent`). `mode=relaxed` does not set a cap: it reverts the key to its
 * unconstrained ceiling and records which layer's cap it displaced. Every consumer (EffectivePrefs,
 * resolveReplyStyle, the ops) reads the resolved wires, so precedence lives here only.
 */
export function opPlanResolveConstraints({ circuit, ctx = {}, wave, args = {} }) {
  const data = { policies: args.policies || ctx.refineData?.policies || loadRefinementData().policies };
  const intentWires = circuit.byType('turn.intent');
  const intentKinds = new Set(intentWires.map((w) => attrFirst(w, 'kind')).filter(Boolean));

  const candidates = new Map();
  const push = (key, entry) => {
    if (!key) return;
    if (!candidates.has(key)) candidates.set(key, []);
    candidates.get(key).push(entry);
  };

  const globalStore = ctx.catalog?.prefs || ctx.globalPrefs || null;
  if (globalStore?.all) {
    for (const [key, vals] of Object.entries(globalStore.all())) {
      if (!vals.length) continue;
      push(key, { rank: LAYER_RANK.global, layer: 'global', val: vals[0], mode: 'enforce', priority: LAYER_RANK.global });
    }
  }

  for (const policy of data.policies) {
    if (policy.intents.length && !policy.intents.some((k) => intentKinds.has(k))) continue;
    const layer = policy.beatsSession ? 'task' : 'task_low';
    push(policy.key, {
      rank: LAYER_RANK[layer],
      layer,
      val: policy.val,
      mode: policy.mode,
      priority: policy.priority,
      viaPolicy: policy.name,
    });
  }

  const sessionPrefs = ctx.session?.prefs || args.sessionPrefs || {};
  for (const [key, raw] of Object.entries(sessionPrefs)) {
    const val = Array.isArray(raw) ? raw[0] : raw;
    if (val === undefined || val === null) continue;
    push(key, { rank: LAYER_RANK.session, layer: 'session', val, mode: 'enforce', priority: LAYER_RANK.session });
  }

  for (const ti of intentWires) {
    const key = attrFirst(ti, 'arg.pref');
    if (!key) continue;
    if (attrFirst(ti, 'arg.scope') !== 'turn') continue;
    const action = attrFirst(ti, 'arg.action', 'set');
    const relaxed = action === 'relax';
    push(key, {
      rank: LAYER_RANK.request,
      layer: 'request',
      val: attrFirst(ti, 'arg.val'),
      mode: relaxed ? 'relaxed' : attrFirst(ti, 'arg.mode', 'enforce'),
      priority: LAYER_RANK.request,
      viaIntent: ti.id,
    });
  }

  const resolved = new Map();
  for (const [key, entries] of candidates.entries()) {
    const ordered = [...entries].sort((a, b) => (a.rank - b.rank) || (a.priority - b.priority));
    const winner = ordered[ordered.length - 1];
    const displaced = ordered.length > 1 ? ordered[ordered.length - 2] : null;
    const layerLabel = (e) => LAYER_LABEL[e.layer] || e.layer;
    let info = { ...winner, val: winner.val };
    if (winner.mode === 'relaxed') {
      const ceiling = CONSTRAINT_CEILINGS[key] ?? displaced?.val ?? winner.val;
      info = { ...winner, val: ceiling, mode: 'relaxed', overrode: displaced ? layerLabel(displaced) : undefined };
    } else if (displaced && layerLabel(displaced) !== layerLabel(winner)) {
      info.overrode = layerLabel(displaced);
    }
    resolved.set(key, info);
  }

  const stale = circuit.byType('constraint.resolved').map((w) => w.id);
  if (stale.length) circuit.applyPatch({ retract: stale }, { viaOp: 'plan.resolve_constraints', wave });

  const added = [];
  const ids = new Map();
  for (const [key, info] of resolved.entries()) {
    const id = circuit.nextId('cr');
    ids.set(key, id);
    added.push(circuit.makeWire(id, 'constraint.resolved', {
      key,
      val: String(info.val),
      source_layer: LAYER_LABEL[info.layer] || info.layer,
      mode: info.mode,
      overrode: info.overrode,
      via_policy: info.viaPolicy,
      via_intent: info.viaIntent ? `$${info.viaIntent}` : undefined,
      priority: String(info.priority),
    }, {
      key: 'atom',
      val: valKind(info.val),
      source_layer: 'atom',
      mode: 'atom',
      overrode: 'atom',
      via_policy: 'atom',
      via_intent: 'ref',
      priority: 'atom',
    }));
  }
  if (added.length) circuit.applyPatch({ add: added }, { viaOp: 'plan.resolve_constraints', wave });

  // Every step inherits the goal's resolved constraints; the goal carries them so a refinement
  // wave that runs before the steps exist still sees the turn's constraint set.
  const goal = circuit.byType('plan.goal')[0];
  const refs = [...ids.values()].map((id) => `$${id}`);
  if (goal && refs.length) {
    circuit.rewriteWire(goal.id, { constraints: refs }, { replace: false, wave });
  }

  const labels = [...resolved.entries()].map(([key, info]) => `${key}=${info.val}@${LAYER_LABEL[info.layer] || info.layer}${info.mode !== 'enforce' ? `/${info.mode}` : ''}`);
  return { summary: `resolved [${labels.join(', ') || 'none'}]`, resolved: Object.fromEntries(resolved) };
}

const ancestorCaps = (circuit, step) => {
  const caps = [];
  const seen = new Set();
  let cursor = step;
  while (cursor) {
    const parentId = attrFirst(cursor, 'parent');
    if (!parentId || seen.has(parentId)) break;
    seen.add(parentId);
    const parent = circuit.get(parentId);
    if (!parent) break;
    caps.push(attrFirst(parent, 'cap', ''));
    cursor = parent;
  }
  return caps;
};

const isExecutable = (cap, level, rewriters) => level === 'primitive' && Boolean(rewriters?.[cap]);

/** The plan.goal refine_budget/max_depth slots, initialised once from the args/defaults. */
function refineBudgetState(circuit, goal, args, wave) {
  const budget = Number(attrFirst(goal, 'refine_budget', NaN));
  const maxDepth = Number(attrFirst(goal, 'max_depth', NaN));
  const next = {
    refineBudget: Number.isFinite(budget) ? budget : Number(args.refine_budget ?? DEFAULT_REFINE_BUDGET),
    maxDepth: Number.isFinite(maxDepth) ? maxDepth : Number(args.max_depth ?? DEFAULT_MAX_DEPTH),
  };
  if (!Number.isFinite(budget) || !Number.isFinite(maxDepth)) {
    circuit.rewriteWire(goal.id, {
      refine_budget: [String(next.refineBudget)],
      max_depth: [String(next.maxDepth)],
    }, { replace: false, wave });
  }
  return next;
}

const blockStep = (circuit, step, reason, wave) => circuit.rewriteWire(step.id, {
  status: ['blocked'],
  reason: [JSON.stringify(reason)],
}, { replace: false, wave });

/** When nothing refinable is left and something is blocked, the goal is honestly stuck. */
function markGoalStatus(circuit, wave) {
  const goal = circuit.byType('plan.goal')[0];
  if (!goal) return;
  const steps = circuit.byType('plan.step');
  if (!steps.length) return;
  const open = steps.filter((s) => ['identified', 'refining', 'pending', 'executable'].includes(attrFirst(s, 'status', '')));
  const blocked = steps.filter((s) => attrFirst(s, 'status') === 'blocked');
  if (!open.length && blocked.length) {
    circuit.rewriteWire(goal.id, { status: ['blocked'] }, { replace: false, wave });
  }
}

/**
 * op `plan.refine_next` — one refinement wave over the hierarchical plan.
 *
 * Picks the shallowest non-executable step, matches the `refine.rule` data against it (and the
 * refine features), and emits its `emit.*` children: either further subgoals (still `identified`)
 * or primitives whose cap exists in the op registry (`executable`). It records a `plan.refinement`
 * wire with the rule that did it, decrements the goal's `refine_budget`, and stops honestly —
 * `status=blocked` with a reason — when no rule matches, the budget is spent, `max_depth` is
 * reached or the rule would re-emit an ancestor cap.
 */
export function opPlanRefineNext({ circuit, ctx = {}, wave, args = {} }) {
  const rules = args.rules || ctx.refineRules || loadRefinementData().rules;
  const goal = circuit.byType('plan.goal')[0];
  const rewriters = ctx.rewriters || {};
  const { refineBudget, maxDepth } = goal ? refineBudgetState(circuit, goal, args, wave) : {
    refineBudget: Number(args.refine_budget ?? DEFAULT_REFINE_BUDGET),
    maxDepth: Number(args.max_depth ?? DEFAULT_MAX_DEPTH),
  };

  const refinable = circuit.byType('plan.step')
    .filter((s) => ['identified', 'refining'].includes(attrFirst(s, 'status', '')))
    .filter((s) => !attrValues(s, 'children').length)
    .sort((a, b) => (Number(attrFirst(a, 'depth', 0)) - Number(attrFirst(b, 'depth', 0)))
      || (Number(attrFirst(a, 'order', 1)) - Number(attrFirst(b, 'order', 1))));
  if (!refinable.length) return { summary: 'no refinable steps', refined: false };

  const step = refinable[0];
  const cap = attrFirst(step, 'cap', '');
  const level = attrFirst(step, 'level', 'subgoal');

  if (refineBudget <= 0) {
    blockStep(circuit, step, 'refine_budget_exhausted', wave);
    markGoalStatus(circuit, wave);
    return { summary: `blocked ${cap}: refine_budget_exhausted`, refined: false };
  }
  if (Number(attrFirst(step, 'depth', 0)) >= maxDepth) {
    blockStep(circuit, step, 'max_depth_reached', wave);
    markGoalStatus(circuit, wave);
    return { summary: `blocked ${cap}: max_depth_reached`, refined: false };
  }

  const features = refineFeatures(circuit, ctx, step, { refineBudget, maxDepth });
  const rule = rules.find((r) => refineRuleMatches(r, features, { cap, level }));
  if (!rule) {
    blockStep(circuit, step, `no_refine_rule_for_${cap}`, wave);
    markGoalStatus(circuit, wave);
    return { summary: `blocked ${cap}: no refine rule`, refined: false };
  }

  const ancestors = ancestorCaps(circuit, step);
  const cyclic = rule.emits.find((e) => ancestors.includes(e.cap));
  if (cyclic) {
    blockStep(circuit, step, `refine_cycle_${cyclic.cap}`, wave);
    markGoalStatus(circuit, wave);
    return { summary: `blocked ${cap}: cycle on ${cyclic.cap}`, refined: false };
  }

  const parentDepth = Number(attrFirst(step, 'depth', 0));
  const inheritedConstraints = attrValues(step, 'constraints').length
    ? attrValues(step, 'constraints').map(String)
    : attrValues(goal || { attrs: {} }, 'constraints').map(String);
  const rawServes = attrFirst(step, 'serves_intent');
  const servesIntent = rawServes ? (rawServes.startsWith('$') ? rawServes.slice(1) : rawServes) : undefined;

  const refinementId = circuit.nextId('pr');
  const children = rule.emits.map((emit, idx) => {
    const childLevel = emit.level || (rewriters[emit.cap] ? 'primitive' : 'subgoal');
    const argsForChild = {};
    for (const [k, vals] of Object.entries(rule.args)) {
      argsForChild[`arg.${k}`] = vals.length === rule.emits.length ? vals[idx] : vals[0];
    }
    return circuit.makeWire(circuit.nextId('ps'), 'plan.step', {
      cap: emit.cap,
      order: String(emit.order || idx + 1),
      level: childLevel,
      status: isExecutable(emit.cap, childLevel, rewriters) ? 'executable' : 'identified',
      depth: String(parentDepth + 1),
      parent: `$${step.id}`,
      serves_intent: servesIntent ? `$${servesIntent}` : undefined,
      constraints: inheritedConstraints.length ? inheritedConstraints : undefined,
      by_rule: rule.name,
      via_refinement: `$${refinementId}`,
      ...argsForChild,
    }, {
      cap: 'atom',
      order: 'atom',
      level: 'atom',
      status: 'atom',
      depth: 'atom',
      parent: 'ref',
      serves_intent: 'ref',
      constraints: 'ref',
      by_rule: 'atom',
      via_refinement: 'ref',
      ...Object.fromEntries(Object.keys(argsForChild).map((k) => [k, 'atom'])),
    });
  });

  const refinementWire = circuit.makeWire(refinementId, 'plan.refinement', {
    parent_step: `$${step.id}`,
    by_rule: rule.name,
    method: rule.method,
    children: children.map((c) => `$${c.id}`),
    wave: String(wave ?? 0),
  }, { parent_step: 'ref', by_rule: 'atom', method: 'atom', children: 'ref', wave: 'atom' });

  circuit.applyPatch({
    add: [...children, refinementWire],
    rewrite: [{ id: step.id, attrs: { status: ['refining'], children: children.map((c) => `$${c.id}`) } }],
  }, { viaOp: 'plan.refine_next', viaRule: rule.name, wave });

  if (goal) circuit.rewriteWire(goal.id, { refine_budget: [String(refineBudget - 1)] }, { replace: false, wave });
  markGoalStatus(circuit, wave);

  return {
    summary: `refine ${cap} by ${rule.name} -> ${children.map((c) => attrFirst(c, 'cap')).join(', ')}`,
    refined: true,
    rule: rule.name,
    children: children.map((c) => attrFirst(c, 'cap')),
  };
}
