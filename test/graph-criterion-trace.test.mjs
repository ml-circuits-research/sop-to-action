import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';

// Captured from BrainVSS for "Compare Paris and Rome by country".
const syntax = `
@x0 syntax.clause form=imperative verb="Compare" complement=$x2
@x1 syntax.nominal head="Paris"
@x2 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x3
@x3 syntax.nominal head="Rome"
@x4 syntax.relation attachment=ambiguous marker="by" from=$x0 to=$x5
@x5 syntax.nominal head="country"
`;
const reversed = syntax.replace(/head="(Paris|Rome)"/gu, (_, name) => `head="${name === 'Paris' ? 'Rome' : 'Paris'}"`);
const ns = 'http://www.wikidata.org/entity/';
const france = ns + 'Q142';
const italy = ns + 'Q38';
const country = 'http://www.wikidata.org/prop/direct/P17';
const parisEdge = `@fixture.paris kb.edge subject="${ns}Q90" predicate="${country}" object="${france}" source=fixture source_id="paris-country"`;
const romeEdge = `@fixture.rome kb.edge subject="${ns}Q220" predicate="${country}" object="${italy}" source=fixture source_id="rome-country"`;
const aliases = [[ns + 'Q90', 'Paris'], [ns + 'Q220', 'Rome'], [france, 'France', true], [italy, 'Italy', true]];

async function run({ rome = romeEdge, italyLabel = 'Italy', reverse = false } = {}) {
  const synthesizer = await createSynthesizer({
    storage: 'memory',
    edges: parseSop([parisEdge, rome].join('\n')),
    aliases: aliases.map(([term, label, preferred]) => [term, term === italy ? italyLabel : label, preferred]),
    nluReader: {
      name: 'captured-brainvss',
      parse() { assert.fail('Expected captured syntax override'); },
    },
  });
  try {
    const names = reverse ? ['Rome', 'Paris'] : ['Paris', 'Rome'];
    const turn = await synthesizer.createSession().turn(`Compare ${names.join(' and ')} by country`, {
      captureStages: true,
      syntaxSopOverride: reverse ? reversed : syntax,
    });
    const validation = synthesizer.validateCircuit(turn.circuit);
    assert.ok(validation.ok, JSON.stringify(validation.violations));
    return turn;
  } finally {
    await synthesizer.close();
  }
}

const fields = (wire, keys) => keys.map((key) => attrFirst(wire, key));

function inspect(turn, outcome) {
  assert.deepEqual(turn.stages.map(({ name, status }) => [name, status]), [
    ['source_analysis', 'quiescent'],
    ['syntax_to_semantics', 'quiescent'],
    ['expression_analysis', 'quiescent'], ['expression_validation', 'quiescent'],
    ['syntax_to_plan', 'quiescent'], ['plan_refinement', 'quiescent'], ['plan_to_tool', 'quiescent'],
    ['tool_execution', 'quiescent'], ['effect_verification', 'quiescent'], ['result_to_reply', 'quiescent'],
    ['realization', 'quiescent'], ['session_export', 'quiescent'],
  ]);
  const { circuit } = turn;
  function one(type) {
    const wires = circuit.byType(type);
    assert.equal(wires.length, 1, type);
    return wires[0];
  }

  const pair = one('plan.pair');
  const comparison = one('cnl.comparison');
  const status = outcome === 'INCOMPLETE' ? 'incomplete' : 'found';
  assert.deepEqual(fields(comparison, ['pair', 'criterion', 'outcome', 'status']), [pair.id, 'country', outcome, status]);
  assert.deepEqual(fields(one('chat.reply'), ['source', 'result', 'text']), [comparison.id, status, turn.reply]);
  assert.equal(turn.meta.status, status);
  assert.equal(circuit.byType('tool.lookup').length, 0);
  const calls = circuit.byType('tool.graph_lookup');
  const results = circuit.byType('tool.result');
  assert.equal(calls.length, 2);
  assert.equal(results.length, 2);
  assert.notEqual(attrFirst(comparison, 'left_result'), attrFirst(comparison, 'right_result'));

  return ['left', 'right'].map((role) => {
    const step = circuit.get(attrFirst(pair, role));
    assert.deepEqual(fields(step, ['method', 'predicate', 'subject_namespace']), ['method.graph.country', country, ns]);
    assert.equal(calls.filter((call) => attrFirst(call, 'input') === step.id).length, 1);
    const result = circuit.get(attrFirst(comparison, `${role}_result`));
    assert.equal(result.type, 'tool.result');
    assert.equal(attrFirst(result, 'step'), step.id);
    const [label, status, term, value] = fields(result, ['label', 'status', 'term', 'value']);
    assert.deepEqual(fields(comparison, [`${role}_label`, `${role}_status`]), [label, status]);
    if (status === 'found') assert.equal(attrFirst(comparison, `${role}_value`), value);
    const evidence = attrValues(result, 'evidence').map((ref) => {
      const edge = circuit.get(ref);
      assert.equal(edge.type, 'kb.edge');
      assert.deepEqual(fields(edge, ['predicate', 'object', 'source']), [country, term, 'fixture']);
      return attrFirst(edge, 'source_id');
    });
    return { label, status, term, value, evidence };
  });
}

const paris = { label: 'Paris', status: 'found', term: france, value: 'France', evidence: ['paris-country'] };
const rome = { label: 'Rome', status: 'found', term: italy, value: 'Italy', evidence: ['rome-country'] };

test('a criterion turn follows both sourced graph lookups through comparison and realization', async () => {
  const baseline = await run();
  assert.deepEqual(inspect(baseline, 'DIFFERENT'), [paris, rome]);
  assert.equal(baseline.reply, 'The country is different.\nParis: France\nRome: Italy');

  const reverse = await run({ reverse: true });
  assert.deepEqual(inspect(reverse, 'DIFFERENT'), [rome, paris]);
  assert.equal(reverse.reply, 'The country is different.\nRome: Italy\nParis: France');

  const edgeChange = await run({ rome: romeEdge.replace(italy, france) });
  assert.deepEqual(inspect(edgeChange, 'SAME'), [paris, { ...rome, term: france, value: 'France' }]);
  assert.equal(edgeChange.reply, 'The country is the same.\nParis: France\nRome: France');

  const labelChange = await run({ italyLabel: 'France' });
  assert.deepEqual(inspect(labelChange, 'DIFFERENT'), [paris, { ...rome, value: 'France' }]);
  assert.equal(labelChange.reply, 'The country is different.\nParis: France\nRome: France');

  const noProperty = await run({ rome: romeEdge.replace(country, country.replace('P17', 'P131')) });
  assert.deepEqual(inspect(noProperty, 'INCOMPLETE'), [
    paris,
    { label: 'Rome', status: 'missing', term: undefined, value: undefined, evidence: [] },
  ]);
  assert.equal(noProperty.reply, 'I could not complete the country comparison.\nParis: France\nRome: I could not find a result in the available sources.');
});
