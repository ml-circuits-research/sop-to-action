import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { parseSop } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../src/index.mjs';
import { projectNativeRelationEvidence } from '../../src/native-relation-evidence.mjs';
import { selectNativeProperties } from '../../src/native-property-catalog.mjs';

const rules = loadGraphRules(new URL('counterfactual-scope.sop', import.meta.url));
const policy = parseSop(readFileSync(new URL('counterfactual-policy.sop', import.meta.url), 'utf8'));

function typedQuestion({ ownerFeatures = '', propertyFeatures = 'dependent="What"', verb = 'is', extra = '' } = {}) {
  return parseSop(`
@turn dialogue.current speaker=user position=1
@q syntax.clause form=interrogative verb=${JSON.stringify(verb)} subject=$property complement=$owner
@property syntax.nominal head="occupation" ${propertyFeatures}
@owner syntax.nominal head="Jane Austen" ${ownerFeatures}
${extra}
`);
}

function analyze(native) {
  const a2 = interpretSemanticGoals(native);
  const { selected } = selectNativeProperties(native);
  const { wires } = runGraphProgram([...a2.circuit.wires, ...selected, ...policy], rules);
  return [wires.filter(row => row.type === 'audit.copular_property_reading').length,
    wires.filter(row => row.type === 'audit.unmodified_anchor').length];
}

test('the diagnostic alternative retains the same-nominal question and the opposite nominal', () => {
  const input = typedQuestion();
  assert.deepEqual(analyze(input), [1, 1]);
  const knowledgeStore = { graphAvailable: true,
    resolve() { assert.fail('Diagnostic route caused entity resolution'); },
    neighbors() { assert.fail('Diagnostic route caused graph retrieval'); } };
  const a2 = projectNativeRelationEvidence(input, { knowledgeStore, propertyCatalog: 'wikidata5m' });
  assert.equal(a2.relationScopes.length, 0);
  assert.equal(a2.relationRequests.length, 0);
});

test('qualified owners, selection, arbitrary verbs and shared ports cannot masquerade as the guarded family', () => {
  assert.deepEqual(analyze(typedQuestion({ ownerFeatures: 'dependent="historical"' })), [1, 0]);
  assert.deepEqual(analyze(typedQuestion({ propertyFeatures: 'dependent="Which"' })), [0, 0]);
  assert.deepEqual(analyze(typedQuestion({ verb: 'describes' })), [0, 0]);
  assert.deepEqual(analyze(typedQuestion({ extra: '@sibling syntax.clause form=declarative verb="varies" subject=$property' })), [0, 0]);
});
