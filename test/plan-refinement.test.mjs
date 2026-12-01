import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Circuit } from '../src/core/circuit.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrFirst, attrValues, formatWire } from '../src/core/sop.mjs';
import {
  applyStatePrefIntents,
  effectivePrefs,
  PreferenceStore,
  resolvedConstraints,
} from '../src/knowledge/preferences.mjs';
import { createRewriterRegistry } from '../src/rewriters/index.mjs';
import {
  loadRefinementData,
  opPlanExecuteNextStep,
  opPlanRefineNext,
  opPlanResolveConstraints,
} from '../src/rewriters/planner.mjs';
import { resolveReplyStyle } from '../src/rewriters/transforms.mjs';
import { createRng } from '../src/core/rng.mjs';
import { checkOpDeclarations } from '../src/index.mjs';
import { DecisionTableEngine } from '../src/strategies/decision-table.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const PREFS_DIR = p('knowledge/preferences');
// The request-verb intent kinds (summarize/proofread/outline/extract/...) belong to the intent
// taxonomy task (knowledge/rules/intent/patterns.sop + schemas/w.s2a.intent.schema.sop). Until it
// lands, a temp schema re-declares the `kind` slot with the wider enum so these fixtures still
// validate strictly against everything else.
const TAXONOMY_DIR = mkdtempSync(join(tmpdir(), 's2a-plan-refine-'));
const REQUEST_KINDS_SCHEMA = join(TAXONOMY_DIR, 'request-kinds.sop');
writeFileSync(REQUEST_KINDS_SCHEMA, '@kinds.turn.intent.kind core.slot of=turn.intent key=kind required=true present=true kind=atom '
  + 'enum=state_rule enum=state_pref enum=add_knowledge enum=ask_question enum=instruct enum=correct enum=greet '
  + 'enum=smalltalk enum=praise enum=thanks enum=critique enum=epistemic_check enum=command '
  + 'enum=summarize enum=proofread enum=rewrite enum=outline enum=extract enum=compose enum=translate\n');

const SCHEMA_FILES = [
  p('schemas/w.s2a.blackboard.schema.sop'),
  p('schemas/w.s2a.intent.schema.sop'),
  REQUEST_KINDS_SCHEMA,
];
const rewriters = createRewriterRegistry();
const PARAGRAPH = 'Mars is the fourth planet from the Sun and is often called the Red Planet because iron oxide dust covers its surface. '
  + 'It has a thin atmosphere composed mostly of carbon dioxide. '
  + 'Two small irregular moons, Phobos and Deimos, orbit the planet. '
  + 'Olympus Mons on Mars is the tallest volcano in the solar system. '
  + 'Valles Marineris forms a canyon system stretching over four thousand kilometers. '
  + 'Liquid water once flowed across ancient river valleys on Mars.';

// --- fixtures (hand-built circuits: no NLU, no synthesizer boot) --------------

const addIntent = (circuit, attrs) => circuit.addWire(circuit.makeWire(circuit.nextId('ti'), 'turn.intent', attrs, {
  kind: 'atom',
  'arg.pref': 'atom',
  'arg.val': 'atom',
  'arg.scope': 'atom',
  'arg.action': 'atom',
}));

const addGoal = (circuit, { steps = [], ...rest } = {}) => circuit.addWire(circuit.makeWire('pg1', 'plan.goal', {
  mode: 'summarize',
  status: 'solving',
  steps,
  ...rest,
}, { mode: 'atom', status: 'atom', steps: 'ref' }));

const addStep = (circuit, attrs = {}) => circuit.addWire(circuit.makeWire(circuit.nextId('ps'), 'plan.step', {
  cap: 'task.summarize',
  order: '1',
  status: 'identified',
  level: 'subgoal',
  ...attrs,
}, {
  cap: 'atom',
  order: 'atom',
  status: 'atom',
  level: 'atom',
  depth: 'atom',
  parent: 'ref',
  serves_intent: 'ref',
  constraints: 'ref',
  children: 'ref',
  inputs: 'ref',
}));

const constraintOf = (circuit, key) => circuit.byType('constraint.resolved').find((w) => attrFirst(w, 'key') === key) || null;
const stepsWithCap = (circuit, cap) => circuit.byType('plan.step').filter((s) => attrFirst(s, 'cap') === cap);
const globalStore = () => new PreferenceStore({ dir: PREFS_DIR });

// =============================================================================
// 1. The data file: constraint policies + refine rules, strictly validated
// =============================================================================

test('knowledge/rules/plan/refinement.sop validates against the closed blackboard schema', () => {
  const data = loadRefinementData({ cache: false });
  assert.ok(data.policies.length >= 10, `policies: ${data.policies.length}`);
  assert.ok(data.rules.length >= 6, `rules: ${data.rules.length}`);

  const byName = new Map(data.policies.map((x) => [x.name, x]));
  const proofread = byName.get('proofread_discipline');
  assert.equal(proofread.key, 'output_discipline');
  assert.equal(proofread.val, 'verbatim_artifact');
  assert.equal(proofread.mode, 'enforce');
  assert.equal(proofread.beatsSession, true);
  assert.deepEqual(proofread.intents, ['proofread']);

  assert.equal(byName.get('summarize_default_len').val, '4');
  assert.equal(byName.get('summarize_default_len').mode, 'prefer');
  assert.deepEqual(byName.get('outline_allow_lists').intents, ['outline', 'extract']);
  assert.equal(byName.get('outline_preserve_layout').val, 'true');
  // The generic relax example does not cap: it removes a cap.
  assert.equal(byName.get('compose_relax_brevity').mode, 'relaxed');

  const ruleNames = data.rules.map((r) => r.name);
  for (const expected of ['sum_payload_prose', 'sum_core_tight', 'proofread_edit_chain', 'outline_compose_items']) {
    assert.ok(ruleNames.includes(expected), `missing refine.rule ${expected}`);
  }
});

test('both plan refinement ops are declared in knowledge/tools/ops.sop (registry parity holds)', () => {
  const check = checkOpDeclarations({ registry: rewriters });
  assert.equal(check.ok, true, check.message);
  assert.ok(check.declared.includes('plan.resolve_constraints'));
  assert.ok(check.declared.includes('plan.refine_next'));
});

// =============================================================================
// 2. Constraint resolution: request > session > global (task in two strengths)
// =============================================================================

function resolveFixture({ session = {}, intents = [], text = '' } = {}) {
  const circuit = new Circuit();
  for (const intent of intents) addIntent(circuit, intent);
  const store = globalStore();
  const ctx = { catalog: { prefs: store }, session, text, rewriters };
  const res = opPlanResolveConstraints({ circuit, ctx, wave: 1 });
  return { circuit, store, session, ctx, res };
}

test('global max_sentences=4 + session 2 + request "summarize in 3" resolves to 3 with source_layer=request', () => {
  const { circuit, store, session } = resolveFixture({
    session: { prefs: { max_sentences: 2 } },
    intents: [
      { kind: 'instruct', 'arg.scope': 'turn', 'arg.pref': 'max_sentences', 'arg.val': '3', 'arg.action': 'set' },
    ],
    text: `Summarize the following in 3 sentences: ${PARAGRAPH}`,
  });

  const resolved = constraintOf(circuit, 'max_sentences');
  assert.ok(resolved, 'max_sentences was resolved');
  assert.equal(attrFirst(resolved, 'val'), '3');
  assert.equal(attrFirst(resolved, 'source_layer'), 'request');
  assert.equal(attrFirst(resolved, 'mode'), 'enforce');
  assert.equal(attrFirst(resolved, 'overrode'), 'session', 'the request displaced the session cap');
  assert.ok(attrFirst(resolved, 'via_intent'), 'the winning intent is recorded as provenance');

  const prefs = effectivePrefs(store, session, circuit);
  assert.equal(prefs.getNumber('max_sentences'), 3);
  assert.equal(prefs.constraint('max_sentences').sourceLayer, 'request');
  assert.equal(prefs.all().max_sentences[0], '3');
  assert.equal(String(session.prefs.max_sentences), '2', 'a request override never mutates the session');
});

test('a summarize turn takes the task default over the session cap (beats_session=true)', () => {
  const { circuit, store, session } = resolveFixture({
    session: { prefs: { max_sentences: 2 } },
    intents: [{ kind: 'summarize' }],
  });

  const maxs = constraintOf(circuit, 'max_sentences');
  assert.equal(attrFirst(maxs, 'val'), '4');
  assert.equal(attrFirst(maxs, 'source_layer'), 'task');
  assert.equal(attrFirst(maxs, 'overrode'), 'session');
  assert.equal(attrFirst(maxs, 'via_policy'), 'summarize_default_len');

  // The proofread/summarize disciplines arrive as data, not as code branches.
  assert.equal(attrFirst(constraintOf(circuit, 'output_discipline'), 'val'), 'verbatim_artifact');
  assert.equal(attrFirst(constraintOf(circuit, 'output_discipline'), 'source_layer'), 'task');
  assert.equal(attrFirst(constraintOf(circuit, 'pref.followups'), 'val'), 'false');

  const prefs = effectivePrefs(store, session, circuit);
  const style = resolveReplyStyle(prefs, circuit);
  assert.equal(style.maxSentences, 4);
  assert.equal(style.outputDiscipline, 'verbatim_artifact');
  assert.equal(style.followups, false);
  // Backward compatibility: the same call without a circuit keeps the pre-constraint behaviour.
  assert.equal(resolveReplyStyle(prefs).outputDiscipline, 'normal');
});

test('a non-beating task policy sits below the session (beats_session=false)', () => {
  const circuit = new Circuit();
  addIntent(circuit, { kind: 'summarize' });
  const session = { prefs: { max_sentences: 2 } };
  opPlanResolveConstraints({
    circuit,
    ctx: { catalog: { prefs: globalStore() }, session },
    wave: 1,
    args: {
      policies: [{
        name: 'weak_default',
        intents: [],
        key: 'max_sentences',
        val: '1',
        mode: 'enforce',
        beatsSession: false,
        priority: 99,
      }],
    },
  });
  const maxs = constraintOf(circuit, 'max_sentences');
  assert.equal(attrFirst(maxs, 'val'), '2', 'the session wins over a non-beating task policy');
  assert.equal(attrFirst(maxs, 'source_layer'), 'session');
});

test('relax mode reverts a session cap to its ceiling and records the displaced layer', () => {
  const { circuit, store, session } = resolveFixture({
    session: { prefs: { max_sentences: 2 } },
    intents: [
      { kind: 'summarize' },
      { kind: 'instruct', 'arg.scope': 'turn', 'arg.pref': 'max_sentences', 'arg.action': 'relax' },
    ],
  });

  const maxs = constraintOf(circuit, 'max_sentences');
  assert.equal(attrFirst(maxs, 'mode'), 'relaxed');
  assert.equal(attrFirst(maxs, 'val'), '12', 'relaxed means the unconstrained ceiling');
  assert.equal(attrFirst(maxs, 'source_layer'), 'request');
  assert.equal(attrFirst(maxs, 'overrode'), 'task');

  const prefs = effectivePrefs(store, session, circuit);
  assert.equal(prefs.getNumber('max_sentences'), 12, 'the relaxed ceiling wins, never the session cap');
});

test('request-scoped stated preferences are not committed to the session', () => {
  const circuit = new Circuit();
  addIntent(circuit, { kind: 'state_pref', 'arg.scope': 'turn', 'arg.pref': 'max_sentences', 'arg.val': '3' });
  addIntent(circuit, { kind: 'state_pref', 'arg.pref': 'tone', 'arg.val': 'formal' });
  const session = { prefs: {} };
  const changed = applyStatePrefIntents(session, circuit);
  assert.deepEqual(changed, ['tone'], 'only the turn-independent preference is committed');
  assert.deepEqual(session.prefs, { tone: 'formal' });
});

// =============================================================================
// 3. Refinement: identified -> refining -> executable, driven by the data file
// =============================================================================

function refineFixture({ goalRest = {}, stepAttrs = {}, text = PARAGRAPH } = {}) {
  const circuit = new Circuit();
  const intent = addIntent(circuit, { kind: 'summarize' });
  const step = addStep(circuit, { serves_intent: `$${intent.id}`, ...stepAttrs });
  addGoal(circuit, { steps: [`$${step.id}`], ...goalRest });
  return { circuit, step, intent, ctx: { text, rewriters, session: { prefs: {}, history: [] } } };
}

test('a request subgoal refines into executable steps named by the op registry', async () => {
  const { circuit, step, ctx } = refineFixture();
  const rules = loadRefinementData().rules;

  const first = opPlanRefineNext({ circuit, ctx, wave: 2, args: { rules } });
  assert.equal(first.refined, true);
  assert.equal(first.rule, 'sum_payload_prose');

  const core = stepsWithCap(circuit, 'task.summarize_core')[0];
  assert.ok(core, 'the method subgoal was emitted');
  assert.equal(attrFirst(core, 'level'), 'subgoal');
  assert.equal(attrFirst(core, 'status'), 'identified', 'a subgoal is not executable');
  assert.equal(attrFirst(core, 'depth'), '1');
  assert.equal(attrFirst(core, 'parent'), step.id, 'ref values decode without the $ sigil');
  assert.equal(attrFirst(core, 'by_rule'), 'sum_payload_prose');
  assert.equal(attrFirst(core, 'serves_intent'), attrFirst(step, 'serves_intent'));

  const refinement = circuit.byType('plan.refinement')[0];
  assert.equal(attrFirst(refinement, 'by_rule'), 'sum_payload_prose');
  assert.equal(attrFirst(refinement, 'method'), 'extractive_prose');
  assert.deepEqual(attrValues(refinement, 'children'), [core.id]);
  assert.equal(attrFirst(core, 'via_refinement'), refinement.id);

  const second = opPlanRefineNext({ circuit, ctx, wave: 3, args: { rules } });
  assert.equal(second.refined, true);
  assert.equal(second.rule, 'sum_core_tight', 'a 6-sentence payload takes the ranking chain');

  const primitive = stepsWithCap(circuit, 'transform.summarize')[0];
  assert.ok(primitive, 'the primitive step was emitted');
  assert.equal(attrFirst(primitive, 'level'), 'primitive');
  assert.equal(attrFirst(primitive, 'status'), 'executable');
  assert.ok(rewriters[attrFirst(primitive, 'cap')], 'an executable step always names a registry op');
  assert.equal(attrFirst(primitive, 'depth'), '2');
  assert.equal(attrFirst(primitive, 'parent'), core.id);

  // The executor runs a refined step exactly like a queued one.
  await opPlanExecuteNextStep({ circuit, ctx, wave: 6 });
  assert.equal(attrFirst(primitive, 'status'), 'done');
  assert.ok(circuit.byType('solve.finding').length > 0, 'the primitive produced output wires');

  // Budget accounting: two waves spent two units of the goal's refine_budget.
  assert.equal(attrFirst(circuit.get('pg1'), 'refine_budget'), '6');
  assert.equal(attrFirst(circuit.get('pg1'), 'max_depth'), '4');
  assert.equal(attrFirst(circuit.get('pg1'), 'status'), 'solving', 'nothing is blocked yet');

  const validated = new SchemaValidator(SCHEMA_FILES).validate(circuit, { strictUnknownTypes: true });
  assert.equal(validated.ok, true, JSON.stringify(validated.violations.slice(0, 3)));
});

test('a short payload takes the direct-extraction rule instead', () => {
  const circuit = new Circuit();
  const intent = addIntent(circuit, { kind: 'summarize' });
  const step = addStep(circuit, { cap: 'task.summarize_core', depth: '1', serves_intent: `$${intent.id}` });
  addGoal(circuit, { steps: [`$${step.id}`] });
  const ctx = { text: 'Summarize: Mars is red. It has two moons.', rewriters };
  const res = opPlanRefineNext({ circuit, ctx, wave: 2 });
  assert.equal(res.rule, 'sum_core_short');
  assert.equal(attrFirst(stepsWithCap(circuit, 'transform.summarize')[0], 'status'), 'executable');
});

test('children inherit the parent constraint refs, so every step sees the same constraints', () => {
  const circuit = new Circuit();
  const intent = addIntent(circuit, { kind: 'summarize' });
  addIntent(circuit, { kind: 'instruct', 'arg.scope': 'turn', 'arg.pref': 'max_sentences', 'arg.val': '3' });
  const step = addStep(circuit, { serves_intent: `$${intent.id}` });
  addGoal(circuit, { steps: [`$${step.id}`] });
  const ctx = { catalog: { prefs: globalStore() }, session: { prefs: {} }, text: PARAGRAPH, rewriters };

  opPlanResolveConstraints({ circuit, ctx, wave: 1 });
  const resolvedIds = circuit.byType('constraint.resolved').map((w) => w.id);
  assert.ok(resolvedIds.length > 0);
  assert.deepEqual(attrValues(circuit.get('pg1'), 'constraints'), resolvedIds);

  opPlanRefineNext({ circuit, ctx, wave: 2 });
  const child = stepsWithCap(circuit, 'task.summarize_core')[0];
  assert.deepEqual(attrValues(child, 'constraints'), resolvedIds);
});

test('refinement stops honestly: no matching rule and an exhausted budget both block', () => {
  // (a) no refine.rule matches the cap -> blocked, no children, and the goal is blocked too.
  const noRule = refineFixture({ stepAttrs: { cap: 'task.translate' } });
  const blocked = opPlanRefineNext({ circuit: noRule.circuit, ctx: noRule.ctx, wave: 2 });
  assert.equal(blocked.refined, false);
  const stuck = stepsWithCap(noRule.circuit, 'task.translate')[0];
  assert.equal(attrFirst(stuck, 'status'), 'blocked');
  assert.match(attrFirst(stuck, 'reason', ''), /no_refine_rule_for_task.translate/);
  assert.equal(noRule.circuit.byType('plan.step').length, 1, 'no children were invented');
  assert.equal(noRule.circuit.byType('plan.refinement').length, 0);
  assert.equal(attrFirst(noRule.circuit.get('pg1'), 'status'), 'blocked');

  // (b) the goal's refine_budget runs out -> blocked, never a silent fixpoint loop.
  const spent = refineFixture({ goalRest: { refine_budget: '0', max_depth: '4' } });
  const exhausted = opPlanRefineNext({ circuit: spent.circuit, ctx: spent.ctx, wave: 2 });
  assert.equal(exhausted.refined, false);
  const step = stepsWithCap(spent.circuit, 'task.summarize')[0];
  assert.equal(attrFirst(step, 'status'), 'blocked');
  assert.match(attrFirst(step, 'reason', ''), /refine_budget_exhausted/);
  assert.equal(spent.circuit.byType('plan.refinement').length, 0);

  // (c) max_depth is honoured the same way.
  const deep = refineFixture({ goalRest: { refine_budget: '8', max_depth: '0' } });
  opPlanRefineNext({ circuit: deep.circuit, ctx: deep.ctx, wave: 2 });
  const deepStep = stepsWithCap(deep.circuit, 'task.summarize')[0];
  assert.equal(attrFirst(deepStep, 'status'), 'blocked');
  assert.match(attrFirst(deepStep, 'reason', ''), /max_depth_reached/);
});

test('a request kind refines into the registered text tools, never into prose', () => {
  const circuit = new Circuit();
  const intent = addIntent(circuit, { kind: 'proofread' });
  const step = addStep(circuit, { cap: 'task.proofread', serves_intent: `$${intent.id}` });
  addGoal(circuit, { mode: 'proofread', steps: [`$${step.id}`] });
  const ctx = { text: 'She go to an university yesterday.', rewriters };

  opPlanRefineNext({ circuit, ctx, wave: 2 });
  const chain = ['text.spell_check', 'text.grammar_check', 'text.lm_rank_edits']
    .map((cap) => stepsWithCap(circuit, cap)[0]);
  for (const child of chain) {
    assert.equal(attrFirst(child, 'level'), 'primitive');
    assert.equal(attrFirst(child, 'status'), 'executable', 'every proofread primitive names a registered op');
    assert.equal(typeof rewriters[attrFirst(child, 'cap')], 'function');
  }
  assert.deepEqual(chain.map((s) => attrFirst(s, 'order')), ['1', '2', '3']);

  const again = opPlanRefineNext({ circuit, ctx, wave: 3 });
  assert.equal(again.refined, false, 'the chain is fully refined: no step left to expand');
  for (const child of chain) assert.equal(attrFirst(child, 'status'), 'executable');
  assert.equal(attrFirst(circuit.get('pg1'), 'status'), 'solving', 'the plan is ready to solve');
});

// =============================================================================
// 4. Acceptance demo: "Summarize the following in 3 sentences: <paragraph>"
// =============================================================================

test('demo: one summarize turn, from resolved constraints to a refined plan', () => {
  const circuit = new Circuit();
  const request = `Summarize the following in 3 sentences: ${PARAGRAPH}`;
  const store = globalStore();
  const session = { prefs: { max_sentences: 2 } };

  const summarizeIntent = addIntent(circuit, { kind: 'summarize' });
  addIntent(circuit, { kind: 'instruct', 'arg.scope': 'turn', 'arg.pref': 'max_sentences', 'arg.val': '3', 'arg.action': 'set' });
  const step = addStep(circuit, { cap: 'task.summarize', serves_intent: `$${summarizeIntent.id}` });
  addGoal(circuit, { mode: 'summarize', steps: [`$${step.id}`] });

  const ctx = { text: request, catalog: { prefs: store }, session, rewriters };

  const resolved = opPlanResolveConstraints({ circuit, ctx, wave: 3 });
  const wave1 = opPlanRefineNext({ circuit, ctx, wave: 4 });
  const wave2 = opPlanRefineNext({ circuit, ctx, wave: 5 });

  const prefs = effectivePrefs(store, session, circuit);
  const style = resolveReplyStyle(prefs, circuit);

  console.log('\n--- constraint.resolved -------------------------------------------');
  for (const w of circuit.byType('constraint.resolved')) console.log(formatWire(w));
  console.log('--- plan wires ---------------------------------------------------');
  for (const w of circuit.wires.filter((x) => x.type.startsWith('plan.'))) console.log(formatWire(w));
  console.log('--- what every op now sees ---------------------------------------');
  console.log(`max_sentences=${prefs.getNumber('max_sentences')} output_discipline=${style.outputDiscipline} followups=${style.followups} preserve_layout=${style.preserveLayout}`);
  console.log(`resolver: ${resolved.summary}`);
  console.log(`refine:   ${wave1.summary} | ${wave2.summary}`);

  // request > task > session > global, end to end.
  assert.equal(attrFirst(constraintOf(circuit, 'max_sentences'), 'val'), '3');
  assert.equal(attrFirst(constraintOf(circuit, 'max_sentences'), 'source_layer'), 'request');
  assert.equal(attrFirst(constraintOf(circuit, 'output_discipline'), 'val'), 'verbatim_artifact');
  assert.equal(style.maxSentences, 3);
  assert.equal(style.outputDiscipline, 'verbatim_artifact');
  assert.equal(style.followups, false);
  assert.equal(resolvedConstraints(circuit).get('max_sentences').val, '3');

  // The plan ends with one executable primitive that names a real op and the turn's constraints.
  const primitive = stepsWithCap(circuit, 'transform.summarize')[0];
  assert.equal(attrFirst(primitive, 'status'), 'executable');
  assert.ok(rewriters[attrFirst(primitive, 'cap')]);
  assert.ok(attrValues(primitive, 'constraints').length > 0);
  assert.equal(attrFirst(circuit.get('pg1'), 'refine_budget'), '6');

  const validated = new SchemaValidator(SCHEMA_FILES).validate(circuit, { strictUnknownTypes: true });
  assert.equal(validated.ok, true, JSON.stringify(validated.violations.slice(0, 3)));
});

// =============================================================================
// 5. Decision-table wiring (the exact lines recommended for tables.sop)
// =============================================================================

test('the recommended dt rules drive resolution + refinement end to end', async () => {
  const dtPath = join(TAXONOMY_DIR, 'plan-refine-dt.sop');
  writeFileSync(dtPath, `@g.plan dt.group name=g_plan phase=plan policy=all_matches priority=90 f.assimilated=true f.has_plan=false post_op=plan.finalize_initial post_op=plan.resolve_constraints
@r.plan.request dt.rule group=g_plan name=plan_request_subgoal priority=95 f.intent=summarize op=plan.emit_step arg.cap=task.summarize arg.order=1 arg.level=subgoal arg.status=identified arg.serves_intent=ti1
@g.refine dt.group name=g_refine phase=plan policy=first_match priority=85 f.assimilated=true min.refinable_steps=1 f.plan_status=solving
@r.refine.next dt.rule group=g_refine name=refine_next_step priority=85 min.refinable_steps=1 op=plan.refine_next
@g.solve dt.group name=g_solve phase=solve policy=first_match priority=80 min.executable_steps=1
@r.solve.next dt.rule group=g_solve name=dispatch_executable_step priority=80 min.executable_steps=1 op=plan.execute_next_step
`);

  const circuit = Circuit.fromSop('@tm1 turn.meta bound=true assimilated=true\n@ti1 turn.intent kind=summarize\n');
  const store = globalStore();
  const session = { prefs: { max_sentences: '2' }, history: [], memory: { likes: [], facts: [] } };
  const ctx = {
    text: 'Summarize: Mars is red. It has two moons. It has a big volcano.',
    catalog: { prefs: store },
    session,
    prefs: effectivePrefs(store, session),
    rewriters,
    rng: createRng(7),
  };

  const engine = new DecisionTableEngine([dtPath]);
  const res = await engine.run(circuit, ctx);

  const groups = circuit.trace.map((t) => t.group);
  assert.deepEqual(groups, ['g_plan', 'g_refine', 'g_refine', 'g_solve'], `waves: ${res.waves}`);
  assert.equal(res.waves, 4);

  // The plan wave resolved the turn's constraints AND attached them to the goal.
  const goal = circuit.get('pg1');
  assert.equal(attrValues(goal, 'constraints').length, circuit.byType('constraint.resolved').length);
  assert.equal(attrFirst(constraintOf(circuit, 'max_sentences'), 'source_layer'), 'task');

  // Two refinement waves, then the executor ran the executable primitive.
  assert.equal(circuit.byType('plan.refinement').length, 2);
  const primitive = stepsWithCap(circuit, 'transform.summarize')[0];
  assert.equal(attrFirst(primitive, 'level'), 'primitive');
  assert.equal(attrFirst(primitive, 'status'), 'done');
  assert.deepEqual(attrValues(primitive, 'constraints'), attrValues(goal, 'constraints'));
  assert.equal(attrFirst(circuit.get('pg1'), 'refine_budget'), '6');
});
