import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { lowerNativeRefinement } from '../../lowering/src/index.mjs';
import { projectNativeSemanticTurn } from '../../semantics/src/index.mjs';
import { prepareNativeArtifactStructures, prepareNativeCreativePlans, preserveSemanticGoals } from '../src/index.mjs';

const request = (head, marker) => `
@write syntax.clause form=imperative verb="write" complement=$artifact
@artifact syntax.nominal head="${head}" dependent="a" dependent="compact"
@topic syntax.nominal head="migrating butterflies"
${marker ? `@subject syntax.relation from=$artifact to=$topic marker="${marker}"` : ''}
`;

const fixture = source => preserveSemanticGoals(projectNativeSemanticTurn(parseSop(source)).circuit).circuit;
const plan = (source, options) => prepareNativeCreativePlans(fixture(source), options);
const paths = ({ plans, circuit }) => plans.map(path =>
  attrValues(path, 'transition').map(id => field(circuit.get(id), 'operation')).join(' ')).sort();

test('story choices combine independently with outcomes and cite the exact A2/A3 preparation', () => {
  const input = fixture(request('story', 'about'));
  const result = prepareNativeCreativePlans(input);
  const baseline = prepareNativeArtifactStructures(input);
  assert.deepEqual(result.refinement.circuit.wires, baseline.refinement.circuit.wires);
  assert.deepEqual(result.preparations, baseline.preparations);
  assert.deepEqual(result.plans, prepareNativeCreativePlans(input).plans);
  assert.deepEqual(paths(result), [
    'frame_situation pose_choice reframe_situation',
    'frame_situation pose_choice resolve_consequence',
    'frame_situation pose_obstacle reframe_situation',
    'frame_situation pose_obstacle resolve_consequence',
  ]);
  const [seed] = result.preparations;
  for (const path of result.plans) {
    assert.equal(field(path, 'preparation'), seed.id);
    assert.equal(field(path, 'event'), field(seed, 'event'));
    assert.equal(field(path, 'obligation'), field(seed, 'obligation'));
    assert.equal(field(path, 'theme'), 'topic');
    assert.equal(field(path, 'theme_relation'), 'subject');
    assert.equal(field(path, 'theme_status'), 'mentioned');
    assert.equal(field(path, 'authority'), 'none');
    assert.equal(field(path, 'world_mode'), 'fictional_design');
    assert.equal(field(path, 'constraint_status'), 'open');
    assert.deepEqual(attrValues(result.circuit.get(field(seed, 'artifact')), 'dependent'), ['a', 'compact']);
    assert.deepEqual(attrValues(path, 'blocker'), attrValues(result.circuit.get(field(seed, 'refinement')), 'blocker'));
  }
  assert.deepEqual(result.circuit.byType('kb.edge'), baseline.circuit.byType('kb.edge'));
  const before = lowerNativeRefinement(baseline.refinement.circuit);
  const after = lowerNativeRefinement(result.refinement.circuit);
  for (const slot of ['status', 'receipt', 'invocations', 'destinations', 'dispositions', 'capabilityGaps']) {
    assert.deepEqual(after[slot], before[slot]);
  }
});

test('the same interpreter composes lyric and evidence-dependent description paths', () => {
  const poem = plan(request('poem', 'about'));
  assert.equal(poem.plans.length, 4);
  assert.ok(paths(poem).every(path => path.startsWith('establish_voice ')));
  assert.ok(poem.plans.every(path => field(path, 'world_mode') === 'expressive_design' && field(path, 'theme') === 'topic'));

  const description = plan(request('description', 'of'));
  assert.deepEqual(paths(description), ['scope_subject arrange_attribute_evidence', 'scope_subject arrange_spatial_evidence']);
  assert.ok(description.plans.every(path => field(path, 'world_mode') === 'evidence_required' && field(path, 'theme') === 'topic'));
  assert.deepEqual(description.circuit.byType('kb.edge'), []);
});

test('missing, competing, ambiguous and participant-reference themes remain open with source evidence preserved', () => {
  const natural = request('poem', 'about');
  for (const input of [
    request('poem'),
    natural + '\n@other syntax.nominal head="oceans"\n@rival syntax.relation from=$artifact to=$other marker="about"',
    natural.replace('marker="about"', 'marker="about" attachment=ambiguous'),
    natural.replace('migrating butterflies', 'it'),
  ]) {
    const result = plan(input);
    assert.equal(result.plans.length, 4);
    for (const path of result.plans) {
      assert.equal(field(path, 'theme_status'), 'open');
      assert.equal(field(path, 'theme'), undefined);
      assert.equal(field(path, 'theme_relation'), undefined);
    }
    if (input.includes('@rival')) assert.deepEqual(attrValues(result.plans[0], 'qualifier').sort(), ['rival', 'subject']);
    if (input.includes('@subject')) assert.equal(result.circuit.get('subject').type, 'syntax.relation');
  }
});

test('a new form and reachable path transfer entirely through SOP declarations', () => {
  const source = request('triptych', 'regarding');
  assert.deepEqual(plan(source).plans, []);
  const grammarCatalog = parseSop(`
@form plan.creative_form head="triptych" grammar=$grammar
@grammar plan.creative_grammar opening=blank closing=linked world_mode=expressive_design
@marker plan.creative_theme_marker grammar=$grammar marker="regarding"
@arrange plan.creative_transition grammar=$grammar from_state=blank to_state=separate rank=2 operation=arrange_panels role=panel
@link plan.creative_transition grammar=$grammar from_state=separate to_state=linked rank=4 operation=relate_panels role=motif
@unreachable plan.creative_transition grammar=$grammar from_state=separate to_state=linked rank=1 operation=incorrect_order role=panel
@broken plan.creative_transition grammar=$grammar from_state=elsewhere to_state=linked rank=5 operation=incorrect_state role=panel
  `);
  const result = plan(source, { grammarCatalog });
  assert.deepEqual(paths(result), ['arrange_panels relate_panels']);
  assert.equal(field(result.plans[0], 'form'), 'form');
  assert.equal(field(result.plans[0], 'theme_relation'), 'subject');
  const evidenceCatalog = grammarCatalog.map(wire => wire.id === 'grammar'
    ? { ...wire, attrs: { ...wire.attrs, world_mode: ['evidence_required'] } }
    : wire);
  const evidencePlan = plan(source, { grammarCatalog: evidenceCatalog });
  assert.equal(field(evidencePlan.plans[0], 'world_mode'), 'evidence_required');
  assert.deepEqual(paths(evidencePlan), paths(result));
  assert.deepEqual(evidencePlan.refinement.circuit.wires, result.refinement.circuit.wires);
  assert.deepEqual(plan(source, { grammarCatalog: grammarCatalog.filter(wire => wire.id !== 'link') }).plans, []);
  assert.deepEqual(plan(source.replace('verb="write"', 'verb="write" negation="not"'), { grammarCatalog }).plans, []);
  assert.deepEqual(plan(source.replace('complement=$artifact', 'complement=$artifact complement=$topic'), { grammarCatalog }).plans, []);
  assert.deepEqual(plan(source, { grammarCatalog, catalog: [] }).plans, []);
});

test('explicit form and length constraints remain in A3 and defer the existing preparation', () => {
  const result = plan(request('poem', 'about') + `
@style syntax.relation from=$write to=$output marker="as"
@output syntax.nominal dependent="a" dependent="YAML" head="document"
@size syntax.relation from=$artifact to=$parts marker="in" attachment=ambiguous
@parts syntax.nominal dependent="exactly" dependent="4" head="paragraphs"
  `);
  const constraints = result.circuit.byType('sem.owned_response_constraint_candidate');
  assert.deepEqual(constraints.map(wire => field(wire, 'dimension')).sort(), ['exact_quantity', 'format']);
  assert.ok(result.circuit.byType('plan.goal_obligation').some(wire => attrValues(wire, 'owned_constraint').length === 2));
  assert.deepEqual(result.plans, []);
  assert.ok(result.circuit.byType('plan.native_method_blocker').some(wire => field(wire, 'reason') === 'response_constraint_unresolved'));
});
