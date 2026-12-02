import { attrFirst, attrValues } from '../core/sop.mjs';
import { readNarrativeRequest } from '../nlu/narrative-request.mjs';

/**
 * The declared `target_scope` of one turn.intent wire. Patterns carry it as the payload alias
 * `arg.target_scope` (the intent engine copies pattern `arg.*` generically); producers that
 * write the structural slot directly are honoured too.
 */
export function intentTargetScope(wire) {
  return attrFirst(wire, 'target_scope', null) || attrFirst(wire, 'arg.target_scope', null) || 'explicit_only';
}

/** Every `target` a turn.intent wire declares (the slot is many=true). */
export function intentTargets(wire) {
  return attrValues(wire, 'target').map(String).filter(Boolean);
}

const ORIGIN_BY_FOCUS = 'qud_ref';

/**
 * Where a `turn.entity` referent came from. Producers may declare `origin`/`confidence` on the
 * wire (a spell bridge that rewrites the user's token must declare origin=spell_inferred with
 * confidence < 0.7); when they do not, the origin is derived generically: a name/surface that
 * literally appears in the turn text is explicit, an entity that only continues an earlier turn
 * is a bound reference, and anything else came from a rewrite of the user's token.
 */
export function entityOrigin(wire, text = '') {
  const declared = attrFirst(wire, 'origin', null);
  if (declared) return declared;
  if (attrFirst(wire, 'from_focus') === 'true') return ORIGIN_BY_FOCUS;
  const low = String(text ?? '').toLowerCase();
  const name = String(attrFirst(wire, 'name', '') || '').toLowerCase();
  const surface = String(attrFirst(wire, 'surface', '') || '').toLowerCase();
  if (!low) return 'explicit';
  if (name && low.includes(name)) return 'explicit';
  if (surface && low.includes(surface)) return 'explicit';
  return 'spell_inferred';
}

/** The confidence of a `turn.entity` referent: declared, else 1.0 explicit / 0.4 rewritten. */
export function entityConfidence(wire, text = '') {
  const declared = attrFirst(wire, 'confidence', null);
  if (declared !== null && declared !== undefined && declared !== '') {
    const n = Number(declared);
    if (Number.isFinite(n)) return n;
  }
  return entityOrigin(wire, text) === 'explicit' ? 1 : 0.4;
}

/**
 * Extract symbolic feature map from the current Blackboard circuit for Decision-Table matching.
 * Reads lex.cue, turn.*, plan.*, and solve.* wires cleanly with zero regexes.
 */
export function extractFeatures(circuit, session = {}, { text = '' } = {}) {
  const clauses = circuit.byType('syntax.clause');
  const lexCues = circuit.byType('lex.cue');
  const questions = circuit.byType('turn.question');
  const claims = circuit.byType('turn.claim');
  const entities = circuit.byType('turn.entity');
  const goals = circuit.byType('plan.goal');
  const steps = circuit.byType('plan.step');
  const findings = circuit.byType('solve.finding');
  const rewrites = circuit.byType('plan.rewrite');
  const replies = circuit.byType('chat.reply');
  const metaState = circuit.byType('turn.meta')[0];

  const primaryGoal = goals[0] || null;
  const pendingSteps = steps.filter((s) => attrFirst(s, 'status') === 'pending').length;
  const knownEntities = entities.filter((e) => attrFirst(e, 'known') === 'true');
  const unknownEntities = entities.filter((e) => attrFirst(e, 'known') !== 'true' && attrFirst(e, 'proper_unknown') === 'true');

  // Hierarchical plan refinement (schemas/w.s2a.blackboard.schema.sop, plan.step.level/status):
  // a rule group can gate on "there is still a non-executable step to refine" (`min.refinable_steps=1`)
  // and on the levels the plan currently has, without any per-step logic in the engine.
  const openSteps = steps.filter((s) => ['identified', 'refining'].includes(attrFirst(s, 'status', '')));
  const refinableSteps = openSteps.filter((s) => attrValues(s, 'children').length === 0).length;
  const executableSteps = steps.filter((s) => attrFirst(s, 'status') === 'executable').length;
  const blockedSteps = steps.filter((s) => attrFirst(s, 'status') === 'blocked').length;
  const planLevels = [...new Set([steps, goals].flat().map((s) => attrFirst(s, 'level')).filter(Boolean))];

  const qKinds = [...new Set(questions.map((q) => attrFirst(q, 'kind')).filter(Boolean))];
  const lexIntents = [...new Set(lexCues.filter((w) => attrFirst(w, 'kind') === 'intent').map((w) => attrFirst(w, 'value')).filter(Boolean))];
  const hasSelfCue = lexCues.some((w) => attrFirst(w, 'kind') === 'self');
  const clauseForms = [...new Set(clauses.map((c) => attrFirst(c, 'form')).filter(Boolean))];

  const validFindings = findings.filter((f) => !['remembered', 'missing_attribute', 'unknown_entity'].includes(attrFirst(f, 'kind')));
  const foundException = findings.some((f) => attrFirst(f, 'kind') === 'class_exception');
  const queryEmpty = (findings.some((f) => attrFirst(f, 'kind') === 'missing_attribute' || attrFirst(f, 'kind') === 'unknown_entity') && validFindings.length === 0)
    || (pendingSteps === 0 && steps.length > 0 && validFindings.length === 0);

  const hasSerendipity = steps.some((s) => attrFirst(s, 'cap') === 'explore.serendipity')
    || findings.some((f) => attrFirst(f, 'kind') === 'serendipity');

  const checkedMemoryBridge = rewrites.some((r) => attrFirst(r, 'reason') === 'memory_serendipity_bridge')
    || findings.some((f) => attrFirst(f, 'kind') === 'memory_bridge');

  const memoryLikes = (session.memory?.likes || []).length;

  // The generic intent layer: every strategy can match on the standardized turn.intent wires
  // (f.intent=<kind>) and on the preference payloads they carry (f.intent_pref_<key>=<value>).
  const intents = circuit.byType('turn.intent');
  const intentKinds = [...new Set(intents.map((w) => attrFirst(w, 'kind')).filter(Boolean))];
  const intentPrefFeatures = {};
  for (const ti of intents) {
    if (attrFirst(ti, 'kind') !== 'state_pref') continue;
    const key = attrFirst(ti, 'arg.pref');
    const val = attrFirst(ti, 'arg.val');
    if (!key) continue;
    intentPrefFeatures[`intent_pref_${key.replaceAll('.', '_').replaceAll('-', '_')}`] = val;
  }
  const hasNegation = clauses.some((c) => attrValues(c, 'negation').length > 0);

  // Referent provenance & scope (see entityOrigin/intentTargetScope above). `short_turn` is the
  // generic "this is a fragment" signal the intent patterns use for bare challenge words
  // ("Really?") that must not claim a longer factual question.
  const origins = [...new Set(entities.map((e) => entityOrigin(e, text)))];
  const confidences = entities.map((e) => entityConfidence(e, text));
  const scopes = [...new Set(intents.map((w) => intentTargetScope(w)))];
  const turnWords = String(text ?? '').trim().split(/\s+/).filter(Boolean).length;

  return {
    bound: attrFirst(metaState, 'bound', 'false'),
    assimilated: attrFirst(metaState, 'assimilated', 'false'),
    has_plan: goals.length > 0 ? 'true' : 'false',
    plan_status: primaryGoal ? attrFirst(primaryGoal, 'status', 'solving') : 'none',
    replan_done: attrFirst(metaState, 'replan_done', 'false'),
    goal_done: attrFirst(metaState, 'goal_done', 'false'),
    // The circuit is already answered. A `ready` plan breaks the rewriting loop on its own; a
    // `blocked` plan keeps that verdict (the gap IS the answer), so the loop needs this structural
    // signal to stop composing the same reply wave after wave.
    has_reply: replies.length > 0 ? 'true' : 'false',
    lex_intent: lexIntents.length ? lexIntents : ['none'],
    has_self_cue: hasSelfCue ? 'true' : 'false',
    clause_form: clauseForms.length ? clauseForms : ['fragment'],
    q_kind: qKinds.length ? qKinds : ['none'],
    has_user_claim: claims.length > 0 ? 'true' : 'false',
    entity_count: entities.length,
    entity_known: knownEntities.length > 0 ? 'true' : 'false',
    has_unknown_entity: unknownEntities.length > 0 ? 'true' : 'false',
    pending_steps: pendingSteps,
    identified_steps: openSteps.length,
    refinable_steps: refinableSteps,
    executable_steps: executableSteps,
    blocked_steps: blockedSteps,
    plan_levels: planLevels.length ? planLevels : ['none'],
    finding_count: validFindings.length,
    found_exception: foundException ? 'true' : 'false',
    query_empty: queryEmpty ? 'true' : 'false',
    has_serendipity: hasSerendipity ? 'true' : 'false',
    has_memory_likes: memoryLikes > 0 ? 'true' : 'false',
    checked_memory_bridge: checkedMemoryBridge ? 'true' : 'false',
    intent: intentKinds.length ? intentKinds : ['none'],
    has_negation: hasNegation ? 'true' : 'false',
    target_scope: scopes.length ? scopes : ['explicit_only'],
    entity_origin: origins.length ? origins : ['none'],
    min_entity_confidence: confidences.length ? Math.min(...confidences) : 1,
    has_spell_inferred: origins.includes('spell_inferred') ? 'true' : 'false',
    turn_words: turnWords,
    short_turn: turnWords > 0 && turnWords <= 5 ? 'true' : 'false',
    ...readNarrativeRequest(circuit, session),
    ...intentPrefFeatures,
  };
}
