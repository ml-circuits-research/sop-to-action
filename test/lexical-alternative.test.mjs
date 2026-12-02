import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst, parseSop } from '../src/core/sop.mjs';

const base = 'https://api.conceptnet.io/c/en/';
const policyPredicate = 'https://api.conceptnet.io/r/FormOf';
const subject = base + 'leaves/n';
const alias = [subject, 'leaves'];
const gloss = (id, term, value) => '@' + id + ' kb.record relation=kind_definition label='
  + JSON.stringify(term) + ' value=' + JSON.stringify(value) + ' source=wordnet31 source_id="src:' + id + '"';
const edge = (id, term, to, predicate = policyPredicate) => '@' + id + ' kb.edge subject=' + JSON.stringify(term)
  + ' object=' + JSON.stringify(to) + ' predicate=' + JSON.stringify(predicate) + ' source=conceptnet57 source_id="assertion:' + id + '"';
const toLeaf = edge('proof', subject, base + 'leaf');
const leaf = gloss('leaf', 'leaf', 'A plant organ.');

async function turn(records, edges = [toLeaf], aliases = [alias], word = 'leaves') {
  const app = await createSynthesizer({
    storage: 'memory', records: parseSop(records.join('\n')), edges: parseSop(edges.join('\n')), aliases, nluReader: { name: 'controlled' },
  });
  try {
    return await app.createSession().turn('Define ' + word + '.', { syntaxSopOverride:
      '@directive syntax.clause form=imperative verb="Define" complement=$term\n@term syntax.nominal head=' + JSON.stringify(word) });
  } finally { await app.close(); }
}

test('a lexical alternative requires a complete noun-form path and preserves the literal goal', async () => {
  const { circuit, reply } = await turn([leaf]);
  const [choice] = circuit.byType('plan.label_choice');
  const proof = circuit.get(attrFirst(choice, 'alternative'));
  assert.equal(proof.type, 'plan.lexical_alternative');
  assert.equal(attrFirst(proof, 'edge'), 'proof');
  assert.equal(attrFirst(circuit.get(attrFirst(proof, 'phrase')), 'text'), 'leaves');
  assert.equal(attrFirst(circuit.get(attrFirst(proof, 'goal')), 'label'), 'leaves');
  assert.equal(attrFirst(circuit.get(attrFirst(proof, 'path')), 'terminal'), base + 'leaf');
  assert.equal(reply, 'A plant organ.');
  const exact = await turn([leaf, gloss('original', 'leaves', 'Exact lexical entry.')]);
  assert.equal(exact.reply, 'Exact lexical entry.');
  const unresolved = await turn([leaf, gloss('another', 'leaf', 'A sheet in a book.')]);
  assert.equal(unresolved.meta.status, 'ambiguous');
});

test('another root, competing lemma, unsupported POS or mismatched surface cannot license fallback', async () => {
  for (const [edges, aliases] of [
    [[toLeaf], [alias, [base + 'leaves/v', 'leaves']]],
    [[toLeaf, edge('another', subject, base + 'leave')], [alias]],
    [[edge('verb', base + 'leaves/v', base + 'leaf')], [[base + 'leaves/v', 'leaves']]],
    [[edge('alias', base + 'leaflet/n', base + 'leaf')], [[base + 'leaflet/n', 'leaves']]],
    [[edge('synonym', subject, base + 'leaf', 'https://api.conceptnet.io/r/Synonym')], [alias]],
  ]) {
    const result = await turn([leaf], edges, aliases);
    assert.equal(result.meta.status, 'missing');
    assert.deepEqual(result.circuit.byType('plan.lexical_alternative'), []);
  }
  assert.deepEqual((await turn([leaf], [toLeaf], [alias], 'Leaves')).circuit.byType('plan.lexical_alternative'), []);
});
