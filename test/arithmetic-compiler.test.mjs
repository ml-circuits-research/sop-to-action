import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';

// BrainVSS omitted the opening parenthesis and absorbed the answer verb into
// the right conjunct on the fixed benchmark turn.
const compoundSyntax = `
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" subject=$x3
@x2 syntax.nominal head="12"
@x3 syntax.coordination conjunction="+" conjunct=$x2 conjunct=$x4
@x4 syntax.nominal head="8)*3-4? Answer"
@x5 syntax.relation marker="with" from=$x4 to=$x6
@x6 syntax.nominal dependent="only" dependent="the" head="number"
@x7 syntax.clause form=fragment complement=$x0
`;

const questionSyntax = `
@what syntax.nominal head="What"
@expression syntax.nominal head="expression"
@question syntax.clause form=interrogative verb="is" subject=$expression complement=$what
`;

const bareNumberSyntax = questionSyntax + `
@format syntax.clause form=imperative verb="Answer"
@with syntax.relation marker="with" from=$format to=$number
@number syntax.nominal head="number" dependent="only" dependent="the"
`;

async function createFixtureSession(t) {
  const synthesizer = await createSynthesizer({
    storage: 'memory',
    records: [],
    nluReader: { name: 'syntax-fixture' },
  });
  t.after(() => synthesizer.close());
  return synthesizer.createSession();
}

test('recovers the fixed expression span and lowers ordered operand references', async (t) => {
  const session = await createFixtureSession(t);
  const turn = await session.turn('What is (12+8)*3-4? Answer with only the number.', {
    syntaxSopOverride: compoundSyntax,
    captureStages: true,
  });
  assert.equal(turn.reply, '56');
  const circuit = turn.circuit;
  const [goal] = circuit.byType('plan.arithmetic_goal');
  const [step] = circuit.byType('plan.arithmetic_step');
  const ast = new Map(circuit.byType('plan.arithmetic_node').map((wire) => [wire.id, wire]));
  const root = ast.get(attrFirst(goal, 'root'));
  const multiply = ast.get(attrFirst(root, 'left'));
  const plus = ast.get(attrFirst(multiply, 'left'));
  assert.equal(attrFirst(step, 'root'), root.id);
  assert.equal(attrFirst(step, 'presentation'), 'plain');
  const [presentation] = circuit.byType('tool.answer_projection_result');
  assert.equal(attrFirst(presentation, 'status'), 'verified');
  assert.deepEqual([root, multiply, plus].map((wire) => attrFirst(wire, 'op')),
    ['subtract', 'multiply', 'add']);
  assert.equal(attrFirst(ast.get(attrFirst(root, 'right')), 'literal'), '4');
  const actions = circuit.byType('tool.arithmetic');
  const values = new Map(circuit.byType('tool.arithmetic_value').map((wire) => [wire.id, wire]));
  const action = actions.find((wire) => attrFirst(wire, 'root') === 'true');
  assert.deepEqual(attrValues(action, 'input').map((id) => attrFirst(values.get(id), 'value')), ['60', '4']);
  assert.deepEqual(circuit.byType('tool.lookup'), []);
});

test('composes new exact expressions and preserves division operand order', async (t) => {
  const session = await createFixtureSession(t);
  for (const [expression, result] of [
    ['18% of 250', '45'],
    ['18%of 250', '45'],
    ['7 times 8, minus 6', '50'],
    ['-12 plus 3', '-9'],
    ['13 - 5 - 2', '6'],
    ['39 divided by (7 - 2)', '7.8'],
    ['(3/5 - 0.2) * 17', '6.8'],
    ['-(-(.2 + .3) - 1.5)', '2'],
    ['20 - (5 - (2 - 1))', '16'],
    ['6 - 4 × 2 + 9 ÷ 3', '1'],
    ['9007199254740993 + 13', '9007199254741006'],
  ]) {
    const turn = await session.turn(`What is ${expression}? Answer with only the number.`, {
      syntaxSopOverride: bareNumberSyntax.replace('head="expression"', 'head=' + JSON.stringify(expression)),
    });
    assert.equal(turn.reply, result, expression);
  }
});

test('does not compute a prefix of a qualified expression or a non-arithmetic numeric question', async (t) => {
  const session = await createFixtureSession(t);
  for (const text of [
    'What is 7 + 8 excluding tax?',
    'What is 7 + 8 modulo 3?',
    'Modulo three: What is 7 + 8?',
    'Now the amount after taxes: What is 7 + 8?',
    'The modulus is seven. What is 7 + 8?',
    'Only the rounded result. What is 7 + 8?',
    'Do not calculate this. What is 7 + 8?',
    'What is 4 + 2? What is 7 + 8?',
    'What is 7 plus 8? Answer with three sentences.',
    'What is 7%3?',
    'What is 2001 A Space Odyssey?',
    'What is 13 + (4 * 2?',
    'What is 4 plus nine words containing the answer?',
    'What is ' + Array(30).fill('1').join(' + ') + '?',
    'I wrote 17 + 20 in my notebook.',
  ]) {
    const turn = await session.turn(text, { syntaxSopOverride: questionSyntax });
    assert.deepEqual(turn.circuit.byType('plan.arithmetic_goal'), [], text);
    assert.deepEqual(turn.circuit.byType('tool.arithmetic'), [], text);
  }
});

test('a numeral lookup and an expression override without matching question syntax remain separate', async (t) => {
  const session = await createFixtureSession(t);
  const lookup = await session.turn('What is 2020?', {
    syntaxSopOverride: questionSyntax.replace('head="expression"', 'head="2020"'),
  });
  assert.equal(lookup.circuit.byType('tool.lookup').length, 1);
  assert.deepEqual(lookup.circuit.byType('tool.arithmetic'), []);

  const title = await session.turn('What is 2001 A Space Odyssey? Just the number.', {
    syntaxSopOverride: questionSyntax.replace('head="expression"', 'head="2001 A Space Odyssey"'),
  });
  assert.equal(title.circuit.byType('tool.lookup').length, 1);
  assert.deepEqual(title.circuit.byType('tool.arithmetic'), []);

  const unrelated = await session.turn('What is 2 + 8?', {
    syntaxSopOverride: '@clause syntax.clause form=declarative verb="write"',
  });
  assert.deepEqual(unrelated.circuit.byType('tool.arithmetic'), []);
});


test('an unattached bare-number constraint licenses neither arithmetic nor a speculative description', async (t) => {
  const session = await createFixtureSession(t);
  for (const text of [
    'What is 9 + 7? Just the number.',
    'What is nine plus seven? Answer with only the number.',
  ]) {
    const turn = await session.turn(text, { syntaxSopOverride: questionSyntax });
    assert.equal(turn.meta.status, 'unsupported', text);
    assert.deepEqual(turn.circuit.byType('tool.arithmetic'), [], text);
    assert.deepEqual(turn.circuit.byType('tool.lookup'), [], text);
  }
});

test('a reply command can carry the opening interrogative marker but no content operand', async (t) => {
  const session = await createFixtureSession(t);
  const syntax = [
    '@what syntax.nominal head="What"',
    '@question syntax.clause form=interrogative verb="is" subject=$rate',
    '@rate syntax.nominal dependent="18" head="%"',
    '@of syntax.relation marker="of" from=$rate to=$amount',
    '@amount syntax.nominal head="250"',
    '@format syntax.clause form=imperative verb="Answer" complement=$what',
    '@with syntax.relation marker="with" from=$format to=$number',
    '@number syntax.nominal dependent="only" dependent="the" head="number"',
  ].join('\n');
  const input = 'What is 18% of 250? Answer with only the number.';
  const grounded = await session.turn(input, { syntaxSopOverride: syntax });
  assert.equal(grounded.reply, '45');
  assert.equal(attrFirst(grounded.circuit.byType('tool.answer_projection_result')[0], 'status'), 'verified');
  const crossed = await session.turn(input, { syntaxSopOverride: syntax.replace('complement=$what', 'complement=$amount') });
  assert.equal(crossed.meta.status, 'unsupported');
  assert.deepEqual(crossed.circuit.byType('tool.arithmetic'), []);
});

test('a standalone calculation may account for one aligned opening question fragment', async (t) => {
  const session = await createFixtureSession(t);
  const grammar = [
    '@what syntax.nominal head="What"',
    '@q syntax.clause form=interrogative verb="is" subject=$expression',
    '@expression syntax.nominal head="13 minus 4"',
    '@query_fragment syntax.clause form=fragment complement=$what',
  ].join('\n');
  const prompt = 'What is 13 minus 4?';
  const good = await session.turn(prompt, { syntaxSopOverride: grammar });
  assert.equal(good.reply, '9');
  const percentGrammar = grammar.replace(
    '@expression syntax.nominal head="13 minus 4"',
    '@expression syntax.nominal dependent="18" head="%"\n' +
    '@of syntax.relation marker="of" from=$expression to=$amount\n' +
    '@amount syntax.nominal head="250"',
  );
  const percent = await session.turn('What is 18% of 250?', { syntaxSopOverride: percentGrammar });
  assert.equal(percent.reply, '45');

  for (const bad of [
    grammar.replace('complement=$what', 'complement=$expression'),
    grammar + '\n@extra syntax.nominal head="What"\n@another syntax.clause form=fragment complement=$extra',
    grammar + '\n@unrelated syntax.clause form=fragment complement=$expression',
  ]) {
    const result = await session.turn(prompt, { syntaxSopOverride: bad });
    assert.deepEqual(result.circuit.byType('tool.arithmetic'), []);
  }
});

test('a standalone calculation accounts for aligned clauses in its admitted context prefix', async (t) => {
  const session = await createFixtureSession(t);
  const question = [
    '@question_word syntax.nominal head="What"',
    '@question syntax.clause form=interrogative verb="is" subject=$expression complement=$question_word',
    '@expression syntax.nominal head="9 plus 7"',
  ].join('\n');
  const topic = [
    '@context syntax.clause form=declarative verb="works" subject=$subject',
    '@subject syntax.nominal head="That"',
    '@topic syntax.clause form=fragment discourse="Now" complement=$device',
    '@device syntax.nominal dependent="the" head="device"',
  ].join('\n');
  const dependent = [
    '@context syntax.clause form=declarative verb="keep" subject=$subject',
    '@subject syntax.nominal head="I"',
    '@dependent syntax.clause form=nonfinite verb="going"',
    '@owned syntax.relation from=$context to=$dependent',
  ].join('\n');
  for (const [prompt, prefix, crossed] of [
    ['That works. Now the device: What is 9 plus 7?', topic, topic.replace('complement=$device', 'complement=$expression')],
    ['I keep going. What is 9 plus 7?', dependent, dependent.replace('from=$context', 'from=$question')],
  ]) {
    const result = await session.turn(prompt, { syntaxSopOverride: prefix + '\n' + question });
    assert.equal(result.reply, '16', prompt);
    const invalid = await session.turn(prompt, { syntaxSopOverride: crossed + '\n' + question });
    assert.deepEqual(invalid.circuit.byType('tool.arithmetic'), [], prompt);
  }
});
