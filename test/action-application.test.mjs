import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst } from '../src/core/sop.mjs';

const numeric = (verb, object, marker, target, owner = 'action', attachment = '') => [
  `@action syntax.clause form=imperative verb="${verb}" complement=$object`,
  `@object syntax.nominal head="${object}"`,
  `@edge syntax.relation from=$${owner} to=$target marker="${marker}"${attachment}`,
  `@target syntax.nominal head="${target}"`,
].join('\n');

const countText = [
  '@action syntax.clause form=imperative verb="Count" complement=$object',
  '@object syntax.nominal head="ab"',
  '@edge syntax.relation marker="in" from=$action to=$target',
  '@target syntax.nominal head="ababcab"',
].join('\n');

async function fixture(t) {
  const engine = await createSynthesizer({
    storage: 'memory',
    records: [],
    nluReader: { name: 'syntax-fixture' },
  });
  t.after(() => engine.close());
  return engine.createSession();
}

test('one role compiler preserves order for arithmetic and text tool ports', async (t) => {
  const session = await fixture(t);
  for (const [prompt, syntax, expected, operation] of [
    ['Subtract 3 from 10.', numeric('Subtract', '3', 'from', '10', 'object', ' attachment=ambiguous'), '7', 'subtract'],
    ['Divide 18 by 3.', numeric('Divide', '18', 'by', '3'), '6', 'divide'],
    ['Count "ab" in "ababcab".', countText, '3', 'count'],
  ]) {
    const result = await session.turn(prompt, { syntaxSopOverride: syntax });
    assert.equal(result.reply, expected, prompt);
    const [authority] = result.circuit.byType('ground.application_authority');
    assert.ok(authority, prompt);
    assert.equal(result.circuit.byType('sem.action_port_map').filter(
      map => map.id === attrFirst(authority, 'mapping') && attrFirst(map, 'operation') === operation,
    ).length, 1, prompt);
    if (operation === 'count') {
      const [goal] = result.circuit.byType('plan.text_goal');
      assert.equal(attrFirst(goal, 'text'), 'ababcab');
      assert.equal(attrFirst(goal, 'argument'), 'ab');
    } else {
      const [goal] = result.circuit.byType('plan.arithmetic_goal');
      assert.equal(attrFirst(goal, 'source'), authority.id);
      assert.deepEqual(result.circuit.byType('tool.parse_expression_ir').map(query => attrFirst(query, 'text')).sort(),
        [prompt.split(' ')[1], prompt.split(' ').at(-1).slice(0, -1)].sort());
    }
  }
});

test('open or crossed action roles never compile orphan arithmetic nodes', async (t) => {
  const session = await fixture(t);
  const bare = numeric('Subtract', '3', 'from', '10');
  for (const [prompt, syntax] of [
    ['Subtract 3 from 10.', bare.replace('from=$action', 'from=$target')],
    ['Subtract 3 from 10 only.', bare],
    ['Subtract 3 from 10.', bare + '\n@other syntax.relation from=$action to=$target marker="from"'],
    ['Subtract 3 from 10.', bare.replace('form=imperative', 'form=imperative negation="not"')],
    ['Subtract 3 from 10.', bare.replace('head="10"', 'head="1"')],
  ]) {
    const result = await session.turn(prompt, { syntaxSopOverride: syntax });
    assert.deepEqual(result.circuit.byType('plan.arithmetic_node'), [], prompt);
    assert.deepEqual(result.circuit.byType('tool.arithmetic'), [], prompt);
  }
});


test('a verified separate formatter composes with source-backed action roles', async (t) => {
  const session = await fixture(t);
  const format = [
    '@format syntax.clause form=imperative verb="Answer"',
    '@with syntax.relation from=$format to=$number marker="with"',
    '@number syntax.nominal head="number" dependent="only" dependent="the"',
  ].join('\n');
  const prompt = 'Subtract 3 from 10. Answer with only the number.';
  const syntax = [numeric('Subtract', '3', 'from', '10'), format].join('\n');
  const result = await session.turn(prompt, { syntaxSopOverride: syntax });
  assert.equal(result.reply, '7');
  const [proof] = result.circuit.byType('tool.answer_projection_result');
  assert.equal(attrFirst(proof, 'status'), 'verified');
  assert.ok(attrFirst(result.circuit.byType('ground.application_authority')[0], 'region_query'));
  const crossed = await session.turn(prompt, { syntaxSopOverride: syntax.replace('to=$number', 'to=$object') });
  assert.deepEqual(crossed.circuit.byType('plan.arithmetic_node'), []);
});

const quotedCount = [
  '@action syntax.clause form=imperative verb="Count" complement=$object modifier="then"',
  '@object syntax.nominal head="sand"',
  '@edge syntax.relation marker="in" from=$action to=$target',
  '@target syntax.nominal head="sand"',
  '@extra syntax.nominal head="sand"',
  '@inside syntax.relation from=$target to=$extra',
].join('\n');

test('the shared quote ledger treats original modifiers and inner edges as literal data', async (t) => {
  const session = await fixture(t);
  const list = 'Count “sand” in “sand then sand”.';
  const count = await session.turn(list, { syntaxSopOverride: quotedCount });
  assert.equal(count.reply, '2');
  const [authority] = count.circuit.byType('ground.application_authority');
  const closure = count.circuit.get(attrFirst(authority, 'literal_proof'));
  assert.equal(closure.type, 'ground.literal_closed');
  assert.ok(closure.attrs.edge.length);
  const repeat = await session.turn('Repeat “amber then amber”.', { syntaxSopOverride: [
    '@action syntax.clause form=imperative verb="Repeat" complement=$object modifier="then"',
    '@object syntax.nominal head="amber"',
    '@extra syntax.nominal head="amber"',
    '@inside syntax.relation from=$object to=$extra',
  ].join('\n') });
  assert.equal(repeat.reply, 'amber then amber');
  assert.equal(repeat.circuit.byType('tool.action_source_value').filter(wire =>
    attrFirst(wire, 'text') === 'amber then amber').length, 2);
  assert.ok(repeat.circuit.byType('ground.literal_closed').length);
});

test('quoted scope still leaves crossing edges and outward modifiers unresolved', async (t) => {
  const session = await fixture(t);
  const outward = await session.turn('Count “sand” in “sand sand” then.', { syntaxSopOverride: quotedCount });
  assert.deepEqual(outward.circuit.byType('ground.application_authority'), []);
  assert.deepEqual(outward.circuit.byType('tool.text_transform'), []);
  const crossing = await session.turn('Count “sand” in “sand then sand”.', {
    syntaxSopOverride: quotedCount.replace('from=$target to=$extra', 'from=$object to=$extra'),
  });
  assert.ok(crossing.circuit.byType('sem.literal_residual').some(wire => attrFirst(wire, 'owner') === 'inside'));
  assert.deepEqual(crossing.circuit.byType('ground.application_authority'), []);
  assert.equal(crossing.reply, '2');
  assert.ok(attrFirst(crossing.circuit.byType('plan.text_goal')[0], 'source_application'));
});

test('literal closure folds original nested groups, fragments, and relations', async (t) => {
  const session = await fixture(t);
  const text = 'Repeat “amber and copper, green”.';
  const syntax = [
    '@action syntax.clause form=imperative verb="Repeat" complement=$object',
    '@object syntax.nominal head="amber"',
    '@other syntax.nominal head="copper"',
    '@green syntax.nominal head="green"',
    '@inner syntax.coordination conjunction="and" conjunct=$object conjunct=$other',
    '@fragment syntax.clause form=fragment complement=$inner',
    '@link syntax.relation from=$fragment to=$green',
  ].join('\n');
  const result = await session.turn(text, { syntaxSopOverride: syntax });
  assert.equal(result.reply, 'amber and copper, green');
  for (const id of ['inner', 'fragment', 'link']) {
    assert.ok(result.circuit.byType('ground.literal_node').some(wire => attrFirst(wire, 'node') === id), id);
  }
  const cyclic = await session.turn(text, {
    syntaxSopOverride: syntax.replace('conjunct=$object conjunct=$other', 'conjunct=$fragment conjunct=$other'),
  });
  assert.deepEqual(cyclic.circuit.byType('ground.application_authority'), []);
});
