import assert from 'node:assert/strict';
import test from 'node:test';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/runtime/program.mjs';

const reader = { name: 'test-syntax' };
const records = (...rows) => parseSop(rows.map(([label, value], i) =>
  `@record.${i} kb.record relation=description source=fixture source_id="row:${i}" label=${JSON.stringify(label)} value=${JSON.stringify(value)}`
).join('\n'));

function request(dependents, head, { question = 'What', verb = 'is', quoted = false, whSubject = false } = {}) {
  const label = [...dependents, head].join(' ');
  return {
    text: `${question} ${verb} ${quoted ? '"' + label + '"' : label}?`,
    syntaxSopOverride: [
      `@wh syntax.nominal head="${question}"`,
      `@request syntax.clause form=interrogative verb="${verb}" ${whSubject ? 'subject=$wh complement=$ref' : 'subject=$ref complement=$wh'}`,
      `@ref syntax.nominal ${dependents.map((word) => 'dependent=' + JSON.stringify(word)).join(' ')} head="${head}"`,
    ].join('\n'),
  };
}

async function withSynth(options, body) {
  const synth = await createSynthesizer({ storage: 'memory', nluReader: reader, ...options });
  try {
    const session = synth.createSession();
    await body(({ text, syntaxSopOverride }) => session.turn(text, { syntaxSopOverride }));
  } finally {
    await synth.close();
  }
}

function chosen(result) {
  const { circuit } = result;
  const replies = circuit.byType('chat.reply');
  assert.equal(replies.length, 1);
  const lookup = circuit.get(attrFirst(replies[0], 'source'));
  assert.equal(lookup.type, 'tool.result');
  return lookup;
}

test('grounds a conservative article alternative and retains both labels and the original method', async () => {
  await withSynth({ records: records(['Water cycle', 'Water circulates through the atmosphere.'],
    ['Volcano', 'A volcanic vent.'], ['Atom', 'A unit of matter.']) }, async (turn) => {
    for (const [dependents, head, expected, whSubject] of [
      [['the', 'water'], 'cycle', 'Water circulates through the atmosphere.', false],
      [['the'], 'volcano', 'A volcanic vent.', true],
      [['the'], 'atom', 'A unit of matter.', false],
    ]) {
      const result = await turn(request(dependents, head, { whSubject }));
      const { circuit } = result;
      assert.equal(result.reply, expected);
      const [goal] = circuit.byType('plan.goal');
      const [alternative] = circuit.byType('plan.label_alternative');
      const [choice] = circuit.byType('plan.label_choice');
      const original = circuit.get(attrFirst(choice, 'exact'));
      const fallback = circuit.get(attrFirst(choice, 'fallback'));
      assert.equal(attrFirst(alternative, 'nominal'), 'ref');
      assert.equal(attrFirst(alternative, 'article'), dependents[0]);
      assert.equal(attrFirst(original, 'label'), [...dependents, head].join(' '));
      assert.equal(attrFirst(fallback, 'label'), [...dependents.slice(1), head].join(' '));
      assert.equal(attrFirst(original, 'goal'), goal.id);
      assert.equal(attrFirst(fallback, 'goal'), goal.id);
      assert.equal(attrFirst(original, 'method'), attrFirst(fallback, 'method'));
      const selected = chosen(result);
      assert.equal(attrFirst(selected, 'step'), fallback.id);
      assert.equal(attrValues(selected, 'evidence').length, 1);
      assert.equal(circuit.get(attrValues(selected, 'evidence')[0]).type, 'kb.record');
    }
  });
});

test('exact lookup wins with ambiguity, case-normalized title matches, and grammatical interrogatives', async () => {
  await withSynth({ records: records(['The Who', 'An English band.'], ['Who', 'A competing stripped label.'],
    ['The Bank', 'Title one.'], ['the bank', 'Title two.'], ['Bank', 'A financial institution.']) }, async (turn) => {
    const name = await turn(request(['The'], 'Who', { question: 'Who', verb: 'are' }));
    assert.equal(name.reply, 'An English band.');
    assert.equal(name.circuit.byType('plan.goal').length, 1);
    assert.equal(name.circuit.byType('plan.label_alternative').length, 0);
    const lowercase = await turn(request(['the'], 'who', { question: 'Who', verb: 'are' }));
    assert.equal(lowercase.reply, 'An English band.');
    assert.equal(attrFirst(chosen(lowercase), 'label'), 'the who');
    const ambiguous = await turn(request(['the'], 'bank'));
    assert.equal(attrFirst(chosen(ambiguous), 'label'), 'the bank');
    assert.equal(attrFirst(chosen(ambiguous), 'status'), 'ambiguous');
  });
});

test('missing, ambiguous, duplicate-evidence, and unavailable candidates retain the original result', async () => {
  await withSynth({ records: records(['crane', 'A bird.'], ['Crane', 'A machine.'],
    ['elm', 'A tree.'], ['Elm', 'A tree.']) }, async (turn) => {
    for (const head of ['crane', 'elm', 'unknown']) {
      const result = await turn(request(['the'], head));
      assert.equal(result.circuit.byType('plan.label_choice').length, 1);
      assert.equal(attrFirst(chosen(result), 'label'), 'the ' + head);
      assert.equal(attrFirst(chosen(result), 'status'), 'missing');
    }
  });
  const directory = mkdtempSync(join(tmpdir(), 'unavailable-article-lookup-'));
  try {
    await withSynth({ storage: 'sqlite', sqlitePath: join(directory, 'missing.sqlite') }, async (turn) => {
      const result = await turn(request(['the'], 'atom'));
      assert.equal(attrFirst(chosen(result), 'label'), 'the atom');
      assert.equal(attrFirst(chosen(result), 'status'), 'unavailable');
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('a quote, title capitalization, or a fused article head leaves only exact lookup', async () => {
  await withSynth({ records: records(['Volcano', 'A volcanic vent.']) }, async (turn) => {
    for (const input of [request(['the'], 'volcano', { quoted: true }), request(['The'], 'Volcano'), request([], 'the volcano')]) {
      const result = await turn(input);
      assert.equal(result.circuit.byType('plan.label_alternative').length, 0);
      assert.equal(attrFirst(chosen(result), 'status'), 'missing');
    }
  });
});

test('indefinite descriptions keep exact lookup without assuming a named instance is the kind', async () => {
  await withSynth({ records: records(['Moon', "Earth's natural satellite."], ['Atom', 'A unit of matter.']) }, async (turn) => {
    for (const [article, head] of [['a', 'moon'], ['an', 'atom']]) {
      const result = await turn(request([article], head));
      const [alternative] = result.circuit.byType('plan.label_alternative');
      const [choice] = result.circuit.byType('plan.label_choice');
      assert.equal(attrFirst(alternative, 'article'), article);
      assert.equal(attrFirst(result.circuit.get(attrFirst(choice, 'fallback')), 'relation'), 'kind_definition');
      assert.equal(attrFirst(chosen(result), 'label'), article + ' ' + head);
      assert.equal(attrFirst(chosen(result), 'status'), 'missing');
    }
  });
});

function kindRows(...rows) {
  return parseSop(rows.map(([label, gloss], i) =>
    '@kind.' + i + ' kb.record relation=kind_definition source=wordnet31 source_id="fixture:sense:' + i
    + '" label=' + JSON.stringify(label) + ' value=' + JSON.stringify(gloss)).join('\n'));
}

test('an indefinite alternate returns a unique kind gloss and preserves the exact-title priority', async () => {
  const sourceRows = records(
    ['Eclipse', 'An encyclopedia article whose scope is unrelated.'],
    ['A Sundial', 'The exact title takes priority.'],
  );
  const kind = kindRows(['eclipse', 'An obscuration of a celestial body.'],
    ['sundial', 'A device that tells time by a shadow.']);
  await withSynth({ records: [...sourceRows, ...kind] }, async (turn) => {
    const result = await turn(request(['an'], 'eclipse'));
    assert.equal(result.meta.status, 'found');
    assert.equal(result.reply, 'An obscuration of a celestial body.');
    const { circuit } = result;
    const [goal] = circuit.byType('plan.goal');
    const [alternative] = circuit.byType('plan.label_alternative');
    const [choice] = circuit.byType('plan.label_choice');
    assert.equal(attrFirst(alternative, 'goal'), goal.id);
    const exact = circuit.get(attrFirst(choice, 'exact'));
    const fallback = circuit.get(attrFirst(choice, 'fallback'));
    assert.deepEqual([attrFirst(exact, 'goal'), attrFirst(fallback, 'goal')], [goal.id, goal.id]);
    assert.deepEqual([attrFirst(exact, 'label'), attrFirst(fallback, 'label')], ['an eclipse', 'eclipse']);
    assert.deepEqual([attrFirst(exact, 'relation'), attrFirst(fallback, 'relation')], ['description', 'kind_definition']);
    const resultWire = chosen(result);
    assert.equal(attrFirst(resultWire, 'step'), fallback.id);
    assert.deepEqual(attrValues(resultWire, 'evidence'), ['kind.0']);
    assert.equal(attrFirst(circuit.get('kind.0'), 'source_id'), 'fixture:sense:0');
    assert.equal(circuit.get('record.0'), null);

    const exactTitle = await turn(request(['a'], 'sundial'));
    assert.equal(exactTitle.reply, 'The exact title takes priority.');
    assert.equal(attrFirst(chosen(exactTitle), 'relation'), 'description');
    const quoted = await turn(request(['an'], 'eclipse', { quoted: true }));
    assert.equal(quoted.circuit.byType('plan.label_choice').length, 0);
    assert.equal(quoted.meta.status, 'missing');
  });
});

test('several kind senses stay ambiguous even when their gloss strings match', async () => {
  const sourceRows = records(['Crane', 'An encyclopedia article about a bird.']);
  const kind = kindRows(
    ['crane', 'A bird.'], ['crane', 'A machine.'],
    ['reed', 'An identical gloss.'], ['reed', 'An identical gloss.'],
  );
  await withSynth({ records: [...sourceRows, ...kind] }, async (turn) => {
    for (const head of ['crane', 'reed']) {
      const result = await turn(request(['a'], head));
      const selected = chosen(result);
      assert.equal(result.meta.status, 'ambiguous');
      assert.equal(attrFirst(selected, 'relation'), 'kind_definition');
      assert.equal(attrValues(selected, 'evidence').length, 2);
      assert.match(result.reply, /several matches/u);
      assert.doesNotMatch(result.reply, /A bird|A machine|identical gloss/u);
    }
  });
});
