import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, readVal, writeVal } from '../../../kernel/src/sop.mjs';
import { realizeNativeObservations } from '../../src/index.mjs';
import { readCases, inspectA6 } from './fixtures.mjs';
import { names, renamed } from './inputs.mjs';
import { type, verifyRealization } from './oracle.mjs';
import { sentenceQuality } from './surface.mjs';
import { normalizedProjection } from './fingerprint.mjs';

const cases = readCases();
function fixture(name) {
  const original = cases.find(row => row.filename === 'sqlite-' + name + '.md');
  assert.ok(original);
  return structuredClone(original.wires);
}
const store = { displayLabel: iri => names.get(iri) };
const labeled = { names, requireLabels: true };
function run(wires) {
  const result = realizeNativeObservations(wires, { knowledgeStore: store });
  const stats = verifyRealization(wires, result, labeled);
  return { result, stats };
}
function altered(input, modify) {
  const { result } = run(input);
  const wires = structuredClone(result.circuit.wires);
  const sameType = wireType => wires.filter(wire => wire.type === wireType);
  const [reply] = sameType(type.reply);
  const sentences = sameType(type.sentence);
  const slots = sameType(type.slot);
  const labels = sameType(type.label);
  modify({ reply, sentences, slots, labels, wires });
  const current = id => wires.find(wire => '$' + wire.id === id);
  const text = reply.attrs.sentence.map(id => field(current(id), 'text')).join('\n');
  if (reply.attrs.text) reply.attrs.text = [JSON.stringify(text)];
  assert.throws(() => verifyRealization(input, {
    status: result.status, reply, sentences: sameType(type.sentence), slots: sameType(type.slot), labels: sameType(type.label),
    text, circuit: new Circuit(wires),
  }, labeled));
}

test('real display names give a readable relation without opaque IDs', () => {
  const { result, stats } = run(fixture('read-capital'));
  assert.match(result.text, /Portugal/u);
  assert.match(result.text, /capital/u);
  assert.match(result.text, /Lisbon/u);
  assert.equal(stats.opaqueTerms, 0);
  assert.equal(stats.sentenceShaped, 1);
});

test('four captured values survive and mixed output still shows its outstanding work', () => {
  const multi = run(fixture('read-multiple-values'));
  for (const label of ['Papua New Guinean Sign Language', 'Hiri Motu', 'Tok Pisin', 'English'])
    assert.ok(multi.result.text.includes(label));
  assert.equal(multi.stats.values, 4);
  assert.equal(multi.stats.sentenceShaped, 4);
  const mixed = run(fixture('mixed-independent-goals'));
  assert.equal(mixed.stats.values, 1);
  assert.equal(mixed.stats.uncertaintyVisible, 1);
  assert.equal(mixed.stats.sentenceShaped, 2);
});

test('reassigned goals and cross-injected labels and values are rejected', () => {
  const mixed = fixture('mixed-independent-goals');
  altered(mixed, ({ sentences }) => {
    sentences[0].attrs.obligation = sentences[1].attrs.obligation;
  });
  const multi = fixture('read-multiple-values');
  altered(multi, ({ slots }) => {
    const objects = slots.filter(wire => field(wire, 'name') === 'object');
    objects[0].attrs.label = objects[1].attrs.label;
    objects[0].attrs.value = objects[1].attrs.value;
  });
  altered(multi, ({ sentences }) => {
    sentences[0].attrs.text = sentences[1].attrs.text;
  });
  altered(multi, ({ labels }) => {
    labels[0].attrs.label = ['"Invented label"'];
  });
});

test('surface mutations cannot claim completeness or completed pending work', () => {
  const mixed = fixture('mixed-independent-goals');
  altered(mixed, ({ sentences }) => {
    const pending = sentences.find(wire => !field(wire, 'text').includes('Lisbon'));
    pending.attrs.text = ['"I recorded the notes."'];
  });
  altered(mixed, ({ sentences }) => {
    const observation = sentences.find(wire => field(wire, 'text').includes('Lisbon'));
    observation.attrs.text = ['"The only capital of Portugal is Lisbon."'];
  });
  assert.ok(sentenceQuality('I have created the file.').completionClaim);
  assert.ok(sentenceQuality('English is the only official language.').completenessClaim);
});

test('renamed and reordered typed inputs realize identical user-facing wording', () => {
  const original = fixture('read-multiple-values');
  const variant = renamed(original);
  inspectA6(variant);
  assert.equal(run(original).result.text, run(variant).result.text);
});

test('zero and one lookup budgets respect ceilings and leave evidence visible', () => {
  const original = fixture('read-multiple-values');
  for (const budget of [0, 1]) {
    const hits = [];
    const result = realizeNativeObservations(original, { labelBudget: budget,
      knowledgeStore: { displayLabel(iri) { hits.push(iri); return names.get(iri); } } });
    const outcome = verifyRealization(original, result, { names });
    assert.equal(hits.length, budget);
    assert.equal(new Set(hits).size, hits.length);
    assert.equal(outcome.values, 4);
    assert.equal(outcome.opaqueTerms, 0);
    assert.ok(outcome.unnamedValues > 0);
    assert.ok(result.labels.some(wire => field(wire, 'status') === 'budget_exceeded'));
  }
});

test('default replay needs neither a label store nor ambient network', () => {
  const original = fixture('read-capital');
  const prior = globalThis.fetch;
  try {
    globalThis.fetch = () => assert.fail('Unexpected network request');
    const result = realizeNativeObservations(original);
    verifyRealization(original, result);
    assert.equal(result.status, 'projected');
    assert.match(result.text, /Portuguese Republic/u);
    assert.equal(verifyRealization(original, result).unnamedValues, 1);
    assert.ok(!result.text.includes('http://www.wikidata.org/entity/Q597'));
    assert.equal(field(result.circuit.byType('exec.observed_relation_value')[0], 'object'), 'http://www.wikidata.org/entity/Q597');
  } finally {
    globalThis.fetch = prior;
  }
});

test('a partial display provider preserves the exact unlabeled object and the known subject', () => {
  const original = fixture('read-capital');
  const result = realizeNativeObservations(original, { knowledgeStore: { displayLabel(iri) {
    return names.get(iri) === 'Lisbon' ? undefined : names.get(iri);
  } } });
  const stats = verifyRealization(original, result, { names });
  assert.equal(stats.values, 1);
  assert.ok(result.text.includes('Portugal'));
  assert.equal(stats.opaqueTerms, 0);
  assert.equal(stats.unnamedValues, 1);
  assert.equal(field(result.circuit.byType('exec.observed_relation_value')[0], 'object'), 'http://www.wikidata.org/entity/Q597');
});

test('public realization rejects cross-owner A6 joins and uncaptured object values', () => {
  const mixed = fixture('mixed-independent-goals');
  const value = mixed.find(wire => wire.type === 'exec.observed_relation_value');
  const pending = mixed.find(wire => wire.type === 'exec.observation_execution_disposition'
    && field(wire, 'status') === 'pending');
  value.attrs.obligation = pending.attrs.obligation;
  assert.throws(() => realizeNativeObservations(mixed));

  const multi = fixture('read-multiple-values');
  const values = multi.filter(wire => wire.type === 'exec.observed_relation_value');
  values[0].attrs.object = values[1].attrs.object;
  assert.throws(() => realizeNativeObservations(multi));
});

test('invalid budgets and model options cannot enable another realization path', () => {
  const original = fixture('read-capital');
  for (const labelBudget of [-1, 1.5, 65]) assert.throws(() => realizeNativeObservations(original, { labelBudget }));
  assert.throws(() => realizeNativeObservations(original, { model: () => assert.fail('Unexpected model call') }));
});

test('unverified subject wording cannot stand in for an observed entity’s display name', () => {
  const original = fixture('read-capital');
  const scopedRequest = original.find(wire => wire.type === 'sem.native_relation_request');
  scopedRequest.attrs.origin = ['history'];
  for (const knowledgeStore of [undefined, { displayLabel: iri => names.get(iri) === 'Lisbon' ? 'Lisbon' : undefined }]) {
    const result = realizeNativeObservations(original, { knowledgeStore });
    const stats = verifyRealization(original, result, { names });
    assert.equal(stats.values, 1);
    assert.equal(stats.unnamedSubjects, 1);
    assert.equal(stats.unnamedValues, knowledgeStore ? 0 : 1);
    assert.equal(stats.opaqueTerms, 0);
    assert.ok(!result.text.includes('Portuguese Republic'));
  }
});

test('realization fingerprints ignore generated addresses while detecting changed evidence provenance', () => {
  const incoming = fixture('read-multiple-values');
  const { result } = run(incoming);
  const projection = result.circuit.wires.slice(incoming.length);
  const ids = new Map(projection.map((wire, n) => [wire.id, 'renamed.surface.' + n]));
  const reordered = structuredClone(projection).reverse();
  for (const wire of reordered) {
    wire.id = ids.get(wire.id);
    wire.attrs = Object.fromEntries(Object.entries(wire.attrs).reverse().map(([key, tokens]) =>
      [key, tokens.toReversed().map(token => {
        const { kind, v } = readVal(token);
        return kind === 'ref' && ids.has(v) ? writeVal(ids.get(v), 'ref') : token;
      })]));
  }
  const baseline = normalizedProjection(projection);
  assert.equal(normalizedProjection(reordered), baseline);

  const objects = reordered.filter(wire => wire.type === type.slot && field(wire, 'name') === 'object');
  objects[0].attrs.witness = objects[1].attrs.witness;
  assert.notEqual(normalizedProjection(reordered), baseline);
});
