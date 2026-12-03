import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectArticleDelivery, inspectLexicalDelivery, witnessedLookupResult } from '../../../eval/fixtures/lexical-forms/evidence.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { createSynthesizer } from '../../../src/runtime/program.mjs';

const text = 'Could you define pronouns?';
const form = 'pronouns';
const lemma = 'pronoun';
const syntax = [
  '@clause syntax.clause form=interrogative subject=$listener auxiliary="Could" verb="define" complement=$term',
  '@listener syntax.nominal head="you"',
  '@term syntax.nominal head="pronouns"',
].join('\n');
const concept = 'https://api.conceptnet.io/c/en/';
const record = (label) => `@definition kb.record label="${label}" relation=kind_definition value="A word used in place of a noun." source=wordnet31 source_id="urn:wordnet:3.1:sense:n:00000001:1:${label}"`;
const edge = '@edge kb.edge subject="' + concept + 'pronouns/n" predicate="https://api.conceptnet.io/r/FormOf" object="' + concept
  + 'pronoun" source=conceptnet57 source_id="fixture:conceptnet-edge"';

async function delivery({ exact = false } = {}) {
  const app = await createSynthesizer({ storage: 'memory', records: parseSop(record(exact ? form : lemma)),
    edges: parseSop(edge), aliases: [[concept + 'pronouns/n', form, true]],
    nluReader: { name: 'controlled syntax' },
  });
  try {
    return await app.createSession().turn(text, { syntaxSopOverride: syntax });
  } finally {
    await app.close();
  }
}

const first = (circuit, type) => circuit.byType(type)[0];
const update = (wire, key, value, kind) => { wire.attrs[key] = [writeVal(value, kind)]; };
const receipt = (circuit, operation, result) => circuit.byType('exec.receipt').find(wire =>
  attrFirst(wire, 'operation') === operation && attrValues(wire, 'writes').includes(result.id));
const verify = (circuit, reply) => inspectLexicalDelivery(circuit, reply, form, [lemma], text);

test('lexical delivery audit requires a witnessed exact lookup and realization', async () => {
  const { circuit, reply } = await delivery({ exact: true });
  assert.deepEqual(verify(circuit, reply), { exact: true, fallback: false });
  for (const mutate of [
    (copy) => {
      const selected = copy.get(attrFirst(first(copy, 'chat.reply'), 'source'));
      receipt(copy, 'tool.lookup', selected).attrs.writes.pop();
    },
    (copy) => update(copy.get('clause'), 'complement', 'listener', 'ref'),
    (copy) => update(receipt(copy, 'cnl.render', first(copy, 'chat.reply')), 'activation', 'unrelated.activation'),
    (copy) => update(first(copy, 'chat.reply'), 'text', 'Unrelated public response.', 'string'),
  ]) {
    const copy = new Circuit(structuredClone(circuit.wires));
    mutate(copy);
    assert.deepEqual(verify(copy, reply), { exact: false, fallback: false });
  }
});

test('lexical fallback audit rejects crossed, extra, and unreceipted witnesses', async () => {
  const { circuit, reply } = await delivery();
  assert.deepEqual(verify(circuit, reply), { exact: false, fallback: true, verified: true, lemma });
  assert.equal(inspectLexicalDelivery(circuit, reply, form, ['other'], text).verified, false);
  for (const [name, mutate] of [
    ['original turn', (copy) => update(first(copy, 'turn.input'), 'text', 'Could you define pronouns? Then repeat.', 'string')],
    ['phrase turn', (copy) => {
      const phrase = copy.get(attrFirst(first(copy, 'plan.lexical_alternative'), 'phrase'));
      update(phrase, 'turn', 'another.turn', 'ref');
    }],
    ['source range', (copy) => {
      const phrase = copy.get(attrFirst(first(copy, 'plan.lexical_alternative'), 'phrase'));
      update(copy.get(attrFirst(phrase, 'span')), 'start', '0', 'integer');
    }],
    ['clause ownership', (copy) => update(copy.get('clause'), 'complement', 'listener', 'ref')],
    ['lookup goal', (copy) => update(first(copy, 'plan.lexical_alternative'), 'goal', 'other.goal', 'ref')],
    ['negated or unavailable exact result', (copy) => {
      const exactId = attrFirst(first(copy, 'plan.label_choice'), 'exact');
      update(copy.byType('tool.result').find(wire => attrFirst(wire, 'step') === exactId), 'status', 'unavailable');
    }],
    ['exact lookup receipt', (copy) => {
      const exactId = attrFirst(first(copy, 'plan.label_choice'), 'exact');
      const exact = copy.byType('tool.result').find(wire => attrFirst(wire, 'step') === exactId);
      update(receipt(copy, 'tool.lookup', exact), 'operation', 'tool.graph_lookup');
    }],
    ['fallback evidence receipt', (copy) => {
      const selected = copy.get(attrFirst(first(copy, 'chat.reply'), 'source'));
      update(receipt(copy, 'tool.lookup', selected), 'writes', selected.id);
    }],
    ['duplicate lookup evidence with extra receipt write', (copy) => {
      const selected = copy.get(attrFirst(first(copy, 'chat.reply'), 'source'));
      selected.attrs.evidence.push(selected.attrs.evidence[0]);
      receipt(copy, 'tool.lookup', selected).attrs.writes.push(writeVal('forged.record'));
      assert.equal(witnessedLookupResult(copy, selected), false);
    }],
    ['fallback result text', (copy) => {
      const selected = copy.get(attrFirst(first(copy, 'chat.reply'), 'source'));
      update(selected, 'value', 'Different tool response.', 'string');
    }],
    ['path probe goal', (copy) => update(first(copy, 'ground.path_probe'), 'request', 'other.goal', 'ref')],
    ['path queried text', (copy) => update(first(copy, 'ground.path_probe'), 'label', 'other', 'string')],
    ['extra lexical alternative', (copy) => {
      const alternative = first(copy, 'plan.lexical_alternative');
      copy.addWire({ ...alternative, id: 'forged.alternative' });
    }],
    ['path receipt', (copy) => {
      const path = first(copy, 'ground.path_result');
      update(receipt(copy, 'ground.path_probe', path), 'scope', 'plan_refinement');
    }],
    ['extra path evidence', (copy) => { first(copy, 'ground.path_result').attrs.evidence.push(writeVal('forged.edge', 'ref')); }],
    ['edge terminal', (copy) => update(first(copy, 'kb.edge'), 'object', concept + 'subject', 'string')],
    ['edge source', (copy) => update(first(copy, 'kb.edge'), 'source', 'fixture')],
    ['record source', (copy) => update(first(copy, 'kb.record'), 'source', 'fixture')],
  ]) {
    const copy = new Circuit(structuredClone(circuit.wires));
    mutate(copy);
    const scored = verify(copy, reply);
    assert.equal(scored.exact, false, name);
    assert.notEqual(scored.verified, true, name);
  }
});

test('definite article fallback is diagnostic only after an aligned determiner and witnessed exact miss', async () => {
  const prompt = 'can you tell me about the cedar island band';
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'controlled syntax' }, records: parseSop(
    '@description kb.record label="Cedar Island Band" relation=description value="The band played folk music." source=fixture source_id="fixture:band"',
  ) });
  try {
    const { circuit, reply } = await app.createSession().turn(prompt, { syntaxSopOverride: [
      '@clause syntax.clause form=interrogative auxiliary="can" verb="tell" subject=$listener complement=$recipient',
      '@listener syntax.nominal head="you"',
      '@recipient syntax.nominal head="me"',
      '@topic syntax.relation from=$clause to=$term marker="about"',
      '@term syntax.nominal dependent="the" dependent="cedar" dependent="island" head="band"',
    ].join('\n') });
    const verify = copy => inspectArticleDelivery(copy, reply, 'the cedar island band', prompt);
    assert.equal(verify(circuit), true);
    for (const [name, mutate] of [
      ['another topic edge', (copy) => update(copy.get('topic'), 'from', 'recipient', 'ref')],
      ['wrong nominal', (copy) => update(first(copy, 'plan.label_alternative'), 'nominal', 'recipient', 'ref')],
      ['crossed determiner span', (copy) => {
        const phrase = copy.byType('sem.nominal_phrase').find(wire => attrFirst(wire, 'root') === 'term');
        update(copy.get(attrFirst(phrase, 'span')), 'source', 'recipient', 'ref');
      }],
      ['rewritten title', (copy) => update(first(copy, 'plan.label_alternative'), 'label', 'island band', 'string')],
      ['substituted exact lookup', (copy) => {
        const exactStep = attrFirst(first(copy, 'plan.label_choice'), 'exact');
        update(copy.byType('tool.result').find(wire => attrFirst(wire, 'step') === exactStep), 'status', 'found');
      }],
      ['fallback receipt without evidence', (copy) => {
        const fallbackResult = copy.get(attrFirst(first(copy, 'chat.reply'), 'source'));
        update(receipt(copy, 'tool.lookup', fallbackResult), 'writes', fallbackResult.id);
      }],
    ]) {
      const copy = new Circuit(structuredClone(circuit.wires));
      mutate(copy);
      assert.equal(verify(copy), false, name);
    }
  } finally {
    await app.close();
  }
});
