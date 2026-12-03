import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { executeNativeObservations } from '../../execution/src/index.mjs';
import { lowerNativeRefinement } from '../../lowering/src/index.mjs';
import { realizeNativeObservations } from '../../realization/src/index.mjs';
import { projectNativeRecordEvidence, projectNativeSemanticTurn } from '../../semantics/src/index.mjs';
import { prepareNativeArtifactStructures, preserveSemanticGoals, refinePlanningGoals } from '../src/index.mjs';

const preserve = source => preserveSemanticGoals(projectNativeSemanticTurn(parseSop(source)).circuit);
const plan = (source, options) => prepareNativeArtifactStructures(preserve(source).circuit, options);

test('an eligible independently scoped artifact yields a typed seed and keeps execution pending', () => {
  const a3 = preserve(`
@build syntax.clause form=imperative verb="create" complement=$artifact
@artifact syntax.nominal head="instrument logbook" dependent="a"
@domain syntax.nominal head="field survey"
@linked syntax.relation from=$artifact to=$domain marker="for"
@sibling syntax.clause form=imperative verb="report" complement=$unrelated
@unrelated syntax.nominal head="coordinates"
  `);
  const result = prepareNativeArtifactStructures(a3.circuit);
  assert.deepEqual(result.refinement.circuit.wires, refinePlanningGoals(a3.circuit).circuit.wires);
  assert.equal(result.preparations.length, 1);
  const [seed] = result.preparations;
  assert.equal(field(seed, 'authority'), 'none');
  assert.equal(field(seed, 'artifact'), 'artifact');
  assert.deepEqual(attrValues(seed, 'qualifier'), ['linked']);
  const refinement = result.circuit.get(field(seed, 'refinement'));
  const method = result.circuit.get(field(seed, 'candidate'));
  const binding = result.circuit.get(field(seed, 'binding'));
  assert.equal(field(refinement, 'reason'), 'method_missing');
  assert.equal(field(refinement, 'status'), 'pending');
  assert.equal(field(method, 'status'), 'eligible');
  assert.equal(field(binding, 'nominal'), 'artifact');
  assert.equal(field(seed, 'port'), field(binding, 'option'));
  for (const proof of [refinement, method, binding]) assert.equal(field(proof, 'obligation'), field(seed, 'obligation'));
  assert.deepEqual(result.refinement.steps, []);
  const a5 = lowerNativeRefinement(result.refinement.circuit);
  const a6 = executeNativeObservations(a5.circuit);
  assert.deepEqual(a5.invocations, []);
  assert.deepEqual(a6.results, []);
  assert.equal(realizeNativeObservations(a6.circuit).status, 'pending');
});

test('preparation uses catalog data and the observed role without relying on a fixed artifact vocabulary', () => {
  const input = `
@create syntax.clause form=imperative verb="write" complement=$artifact
@artifact syntax.nominal head="oscilloscope checklist"
  `;
  const catalog = parseSop(`
@new.plan plan.native_method_declaration frame=$command.create purpose=preparatory result_kind=artifact_structure_specification label="Arrange structure"
@new.parameter plan.native_method_parameter method=$new.plan role=theme value_kind=nominal_mention required=true
  `);
  const withCatalog = plan(input, { catalog });
  assert.equal(withCatalog.preparations.length, 1);
  const [seed] = withCatalog.preparations;
  assert.equal(field(withCatalog.circuit.get(field(seed, 'candidate')), 'method'), 'new.plan');
  assert.equal(field(withCatalog.circuit.get(field(seed, 'artifact')), 'head'), 'oscilloscope checklist');
  assert.deepEqual(plan(input, { catalog: [] }).preparations, []);

  const alternative = parseSop(`
@alternative plan.native_method_declaration frame=$command.create purpose=preparatory result_kind=artifact_structure_specification label="Arrange structure with audience"
@alternative.theme plan.native_method_parameter method=$alternative role=theme value_kind=nominal_mention required=true
@alternative.audience plan.native_method_parameter method=$alternative role=recipient value_kind=nominal_mention required=false
  `);
  const competing = plan(input, { catalog: [...catalog, ...alternative] });
  assert.deepEqual(competing.preparations.map(seed => field(competing.circuit.get(field(seed, 'candidate')), 'method')).sort(),
    ['alternative', 'new.plan']);
});

test('open, competing and assumptive ports do not become directly supported preparation', () => {
  for (const attributes of ['', 'negation="not" complement=$artifact', 'complement=$artifact complement=$rival', 'complement=$pronoun']) {
    const result = plan(`
@create syntax.clause form=imperative verb="write" ${attributes}
@artifact syntax.nominal head="guideline"
@rival syntax.nominal head="checklist"
@pronoun syntax.nominal head="it"
    `, { assumeRolePreferences: true });
    assert.deepEqual(result.preparations, [], attributes);
    assert.deepEqual(result.refinement.steps, [], attributes);
  }
  const question = plan(`
@question syntax.clause form=interrogative verb="write" complement=$artifact
@artifact syntax.nominal head="guide"
  `);
  assert.deepEqual(question.preparations, []);
});

test('ambiguous and shared qualifiers remain on the original circuit', () => {
  const result = plan(`
@write syntax.clause form=imperative verb="write" complement=$artifact
@artifact syntax.nominal head="letter"
@ambiguous syntax.nominal head="style"
@shared syntax.nominal head="destination"
@ambiguous.link syntax.relation from=$artifact to=$ambiguous marker="in" attachment=ambiguous
@shared.link syntax.relation from=$artifact to=$shared marker="about"
@other syntax.clause form=imperative verb="report" complement=$shared
  `);
  assert.equal(result.preparations.length, 1);
  assert.deepEqual(attrValues(result.preparations[0], 'qualifier'), []);
  assert.ok(result.circuit.get('ambiguous.link'));
  assert.ok(result.circuit.get('shared.link'));
});

test('eligible structure also attaches when the ordinary refinement has a different executable read', () => {
  const input = parseSop(`
@request syntax.clause form=imperative verb="write" complement=$artifact
@artifact syntax.nominal head="harbor log"
  `);
  const catalog = parseSop(`
@port sem.native_record_topic_port port=complement
@frame sem.native_record_directive_frame verb="write"
@policy sem.native_record_directive_policy frame=$frame port=$port relation=description
  `);
  const records = projectNativeRecordEvidence(projectNativeSemanticTurn(input).circuit, {
    catalog,
    knowledgeStore: { lookup() { return parseSop(
      '@gloss kb.record label="harbor log" relation=description value="A record of ship movements." source=fixture source_id="fixture:gloss"',
    ); } },
  });
  const result = prepareNativeArtifactStructures(preserveSemanticGoals(records.circuit).circuit);
  assert.equal(result.refinement.status, 'refined');
  assert.equal(field(result.refinement.refinements[0], 'method'), 'captured_record_read');
  assert.equal(result.preparations.length, 1);
  assert.equal(field(result.preparations[0], 'authority'), 'none');
  assert.equal(field(result.preparations[0], 'refinement'), result.refinement.refinements[0].id);
  const a5 = lowerNativeRefinement(result.refinement.circuit);
  assert.equal(a5.invocations.length, 1);
  const a6 = executeNativeObservations(a5.circuit);
  assert.deepEqual(a6.results.map(wire => wire.type), ['exec.observed_record_value']);
});
