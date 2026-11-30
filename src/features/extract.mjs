import { attrFirst } from '../core/sop.mjs';

/**
 * Extract symbolic feature map from the current Blackboard circuit for Decision-Table matching.
 * Reads lex.cue, turn.*, plan.*, and solve.* wires cleanly with zero regexes.
 */
export function extractFeatures(circuit, session = {}) {
  const clauses = circuit.byType('syntax.clause');
  const lexCues = circuit.byType('lex.cue');
  const questions = circuit.byType('turn.question');
  const claims = circuit.byType('turn.claim');
  const entities = circuit.byType('turn.entity');
  const goals = circuit.byType('plan.goal');
  const steps = circuit.byType('plan.step');
  const findings = circuit.byType('solve.finding');
  const rewrites = circuit.byType('plan.rewrite');
  const metaState = circuit.byType('turn.meta')[0];

  const primaryGoal = goals[0] || null;
  const pendingSteps = steps.filter((s) => attrFirst(s, 'status') === 'pending').length;
  const knownEntities = entities.filter((e) => attrFirst(e, 'known') === 'true');
  const unknownEntities = entities.filter((e) => attrFirst(e, 'known') !== 'true' && attrFirst(e, 'proper_unknown') === 'true');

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

  return {
    bound: attrFirst(metaState, 'bound', 'false'),
    assimilated: attrFirst(metaState, 'assimilated', 'false'),
    has_plan: goals.length > 0 ? 'true' : 'false',
    plan_status: primaryGoal ? attrFirst(primaryGoal, 'status', 'solving') : 'none',
    replan_done: attrFirst(metaState, 'replan_done', 'false'),
    lex_intent: lexIntents.length ? lexIntents : ['none'],
    has_self_cue: hasSelfCue ? 'true' : 'false',
    clause_form: clauseForms.length ? clauseForms : ['fragment'],
    q_kind: qKinds.length ? qKinds : ['none'],
    has_user_claim: claims.length > 0 ? 'true' : 'false',
    entity_count: entities.length,
    entity_known: knownEntities.length > 0 ? 'true' : 'false',
    has_unknown_entity: unknownEntities.length > 0 ? 'true' : 'false',
    pending_steps: pendingSteps,
    finding_count: validFindings.length,
    found_exception: foundException ? 'true' : 'false',
    query_empty: queryEmpty ? 'true' : 'false',
    has_serendipity: hasSerendipity ? 'true' : 'false',
    has_memory_likes: memoryLikes > 0 ? 'true' : 'false',
    checked_memory_bridge: checkedMemoryBridge ? 'true' : 'false',
  };
}
