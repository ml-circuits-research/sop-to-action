import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst as a, attrValues as values, parseSop, writeVal } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { fixtureStore } from '../discourse-reference/factual-evidence.mjs';
import { inspectSurface } from './surface.mjs';

test('the surface oracle preserves the original edge, literal gap and native receipts', async () => {
  const text = 'What is the capital of Riva? Answer in one word.';
  const syntax = [
    '@question syntax.nominal head="What"',
    '@ask syntax.clause form=interrogative verb="is" complement=$question subject=$capital',
    '@capital syntax.nominal dependent="the" head="capital"',
    '@of syntax.relation marker="of" from=$capital to=$entity',
    '@entity syntax.nominal head="Riva? Answer"',
    '@format syntax.relation attachment=ambiguous marker="in" from=$ask to=$shape',
    '@shape syntax.nominal dependent="one" head="word"',
  ].join('\n');
  const app = await createSynthesizer({
    ...fixtureStore([{ id: 'riva', label: 'Riva', relation: 'capital', value: 'Briston' }]),
    nluReader: { name: 'typed-oracle-control' },
  });
  try {
    const { circuit, reply } = await app.createSession().turn(text, { syntaxSopOverride: syntax });
    const inspect = input => inspectSurface({ turns: [text] }, input, { a, values, originalSyntax: parseSop(syntax) });
    const original = inspect(circuit);
    assert.equal(reply, 'Briston');
    assert.ok(original.originalPreserved);
    const role = original.relations.find(relation => relation.mode === 'projected');
    const occurrence = original.occurrences.find(result => result.clipped);
    assert.ok(role.exact && role.scopes.length === 1 && role.groundProofs.length === 1);
    assert.ok(occurrence.exact);
    assert.ok(original.labels.some(label => label.exactProjection && label.goals.length === 1));
    function copied(id, patch) {
      return new Circuit(circuit.wires.flatMap(wire => wire.id === id
        ? patch ? [{ ...wire, attrs: { ...wire.attrs, ...patch } }] : []
        : [wire]));
    }
    const changedOwner = inspect(copied(role.id, { parser_owner: [writeVal('capital', 'ref')] }));
    assert.equal(changedOwner.relations.find(wire => wire.id === role.id).exact, false);
    const rewrittenEdge = inspect(copied(role.edge, { from: [writeVal('entity', 'ref')] }));
    assert.equal(rewrittenEdge.originalPreserved, false);
    assert.equal(rewrittenEdge.relations.find(wire => wire.id === role.id).exact, false);
    const changedGap = inspect(copied(occurrence.id, { gap: [writeVal('. ', 'string')] }));
    assert.equal(changedGap.occurrences.find(wire => wire.id === occurrence.id).exact, false);
    const absentReceipt = inspect(copied(occurrence.receipt, null));
    assert.equal(absentReceipt.occurrences.find(wire => wire.id === occurrence.id).exact, false);
    assert.deepEqual(inspect(circuit), original);
  } finally {
    await app.close();
  }
});
