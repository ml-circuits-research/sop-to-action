import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attrFirst as field, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals, projectNativeRecordEvidence } from '../src/index.mjs';

const catalog = parseSop(`
@frame sem.native_record_frame verb="is"
@person sem.native_record_policy frame=$frame demand_kind=person question_head="who" relation=description
@value sem.native_record_policy frame=$frame demand_kind=value question_head="what" relation=kind_definition
`);
const question = (id, label, selector) => `
@${id} syntax.clause form=interrogative verb="is" subject=$${id}.topic complement=$${id}.wh
@${id}.topic syntax.nominal head=${JSON.stringify(label)}
@${id}.wh syntax.nominal head=${JSON.stringify(selector)}
`;
const topics = [question('z', 'Zoo', 'Who'), question('a', 'alpha', 'What'), question('alias', 'ＡLPHA', 'What')];
const [labelFirst] = parseSop(
  '@scarce sem.native_record_budget queries=1 records=4 record_chars=2048 query_order=label query_order=relation normalize=label',
);
const [relationFirst] = parseSop(
  '@scarce sem.native_record_budget queries=1 records=4 record_chars=2048 query_order=relation query_order=label normalize=label',
);

function replay(native, budget) {
  const a2 = interpretSemanticGoals(parseSop(native.join('\n')));
  const calls = [];
  const result = projectNativeRecordEvidence(a2.circuit, {
    catalog, budget, knowledgeStore: { lookup(label, options) { calls.push([label, options]); return []; } },
  });
  const statuses = result.receipts.map(receipt => {
    const request = result.circuit.get(field(receipt, 'request'));
    const scope = result.circuit.get(field(request, 'scope'));
    assert.equal(field(request, 'budget'), budget.id);
    assert.deepEqual(result.circuit.get(budget.id), budget);
    return [field(scope, 'clause'), field(receipt, 'status')];
  }).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return { calls, statuses };
}

test('SOP order chooses a scarce query and preserves normalized aliases across wire order', () => {
  const byLabel = {
    calls: [['alpha', { relation: 'kind_definition', limit: 5 }]],
    statuses: [['a', 'no_match'], ['alias', 'no_match'], ['z', 'query_budget_exceeded']],
  };
  const byRelation = {
    calls: [['Zoo', { relation: 'description', limit: 5 }]],
    statuses: [['a', 'query_budget_exceeded'], ['alias', 'query_budget_exceeded'], ['z', 'no_match']],
  };
  assert.deepEqual(replay(topics, labelFirst), byLabel);
  assert.deepEqual(replay(topics.toReversed(), labelFirst), byLabel);
  assert.deepEqual(replay(topics, relationFirst), byRelation);
  assert.deepEqual(replay(topics.toReversed(), relationFirst), byRelation);
});

test('incomplete or duplicate priority slots cannot turn arrival order into a tie-break', () => {
  for (const order of [['label'], ['label', 'label'], ['relation', 'relation', 'label']]) {
    const malformed = { ...labelFirst, attrs: { ...labelFirst.attrs, query_order: order } };
    assert.throws(() => replay(topics, malformed), /query order/u);
  }
});
