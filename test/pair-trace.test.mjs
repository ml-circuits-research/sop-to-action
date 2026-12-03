import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';

// Captured from BrainVSS for "Compare Saturn and Jupiter".
const syntax = [
  '@x0 syntax.clause form=imperative verb="Compare" complement=$x2',
  '@x1 syntax.nominal head="Saturn"',
  '@x2 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x3',
  '@x3 syntax.nominal head="Jupiter"',
].join('\n');

const saturn = 'Saturn has a prominent ring system.';
const jupiter = 'Jupiter has the Great Red Spot.';
const alternate = 'Jupiter has persistent atmospheric storms.';
const quote = JSON.stringify;
const row = (id, label, value, relation = 'description', source = 'fixture') =>
  `@${id} kb.record label=${quote(label)} relation=${relation} value=${quote(value)} source=${source} source_id=${quote(`pair:${id}`)}`;
const saturnRow = row('fixture.saturn', 'Saturn', saturn);
const jupiterRow = row('fixture.jupiter.a', 'Jupiter', jupiter);
const jupiterDuplicate = row('fixture.jupiter.b', 'Jupiter', jupiter, 'description', 'archive');
const criterion = row('fixture.criterion', 'Jupiter', '1.90 × 10²⁷ kg', 'mass');

async function runTurn(records, {
  question = 'Compare Saturn and Jupiter', map = syntax, unavailable = false,
} = {}) {
  const synthesizer = await createSynthesizer({
    ...(unavailable ? { storage: 'sqlite', sqlitePath: '/dev/null/knowledge.sqlite' }
      : { storage: 'memory', records: parseSop(records.join('\n')) }),
    nluReader: {
      name: 'captured-brainvss',
      parse() { assert.fail('Expected captured syntax override'); },
    },
  });
  try {
    return await synthesizer.createSession().turn(question, { captureStages: true, syntaxSopOverride: map });
  } finally {
    await synthesizer.close();
  }
}

function ofType(wires, type) {
  return wires.filter((wire) => wire.type === type);
}

function one(wires, type) {
  const matches = ofType(wires, type);
  assert.equal(matches.length, 1, `Expected exactly one ${type}`);
  return matches[0];
}

function inspect(turn, leftLabel, rightLabel) {
  assert.deepEqual(turn.stages.map(({ name, status }) => [name, status]), [
    ['source_analysis', 'quiescent'],
    ['syntax_to_semantics', 'quiescent'],
    ['expression_analysis', 'quiescent'], ['expression_validation', 'quiescent'],
    ['syntax_to_plan', 'quiescent'], ['plan_refinement', 'quiescent'], ['plan_to_tool', 'quiescent'],
    ['tool_execution', 'quiescent'], ['effect_verification', 'quiescent'], ['result_to_reply', 'quiescent'], ['realization', 'quiescent'],
    ['session_export', 'quiescent'],
  ]);
  const {
    syntax_to_plan: goals, plan_refinement: plans, plan_to_tool: calls,
    tool_execution: results, result_to_reply: selections, realization: replies,
  } = Object.fromEntries(turn.stages.map(({ name, output }) => [name, parseSop(output)]));
  const goal = one(goals, 'plan.goal');
  assert.deepEqual(['source', 'label', 'right_label', 'relation'].map((key) => attrFirst(goal, key)),
    ['x0', leftLabel, rightLabel, 'description']);
  const pair = one(plans, 'plan.pair');
  const steps = ofType(plans, 'plan.step');
  assert.equal(steps.length, 2);
  assert.equal(attrFirst(pair, 'goal'), goal.id);
  assert.notEqual(attrFirst(pair, 'left'), attrFirst(pair, 'right'));
  const refinements = turn.stages.find(({ name }) => name === 'plan_refinement').waves.flatMap(({ firings }) => firings.flatMap(({ evidence }) => evidence ?? []));
  assert.ok(refinements.some(({ produced }) => [pair, ...steps].every(({ id }) => produced.some((wire) => wire.id === id))));
  assert.equal(ofType(calls, 'tool.lookup').length, 2);
  assert.equal(ofType(results, 'tool.result').length, 2);
  const comparison = one(selections, 'cnl.comparison');
  assert.equal(attrFirst(comparison, 'pair'), pair.id);
  const sides = Object.fromEntries([['left', leftLabel], ['right', rightLabel]].map(([role, label]) => {
    const step = steps.find(({ id }) => id === attrFirst(pair, role));
    assert.ok(step, `Expected the ${role} step`);
    assert.deepEqual(['goal', 'method', 'operation', 'label', 'relation', 'limit'].map((key) => attrFirst(step, key)),
      [goal.id, 'method.lookup', 'lookup', label, 'description', '8']);
    one(calls.filter((wire) => attrFirst(wire, 'input') === step.id), 'tool.lookup');
    const result = one(results.filter((wire) => attrFirst(wire, 'step') === step.id), 'tool.result');
    assert.deepEqual(['label', 'relation'].map((key) => attrFirst(result, key)), [label, 'description']);
    const status = attrFirst(result, 'status');
    const value = attrFirst(result, 'value');
    assert.deepEqual(['result', 'label', 'status'].map((key) => attrFirst(comparison, `${role}_${key}`)),
      [result.id, label, status]);
    const evidence = attrValues(result, 'evidence').map((id) => one(results.filter((wire) => wire.id === id), 'kb.record'));
    for (const record of evidence) {
      assert.equal(attrFirst(record, 'label'), label);
      assert.equal(attrFirst(record, 'relation'), 'description');
      if (status === 'found') assert.equal(attrFirst(record, 'value'), value);
    }
    if (status === 'found') assert.equal(attrFirst(comparison, `${role}_value`), value);
    else assert.equal(value, undefined);
    const provenance = evidence.map((record) => ['source', 'source_id'].map((key) => attrFirst(record, key)));
    return [role, { status, value, provenance }];
  }));
  const status = sides.left.status === 'found' && sides.right.status === 'found' ? 'found' : 'incomplete';
  assert.equal(attrFirst(comparison, 'status'), status);
  const template = `template.comparison.${status}`;
  assert.deepEqual(attrValues(one(selections, 'cnl.render'), 'input'), [comparison.id, template]);
  const reply = one(replies, 'chat.reply');
  assert.deepEqual(['source', 'template', 'result', 'text'].map((key) => attrFirst(reply, key)),
    [comparison.id, template, status, turn.reply]);
  assert.equal(turn.meta.status, status);
  return sides;
}

test('captured BrainVSS comparison follows ordered roles and unequal duplicate evidence through the turn', async () => {
  const records = [criterion, jupiterDuplicate, saturnRow, jupiterRow];
  const baseline = await runTurn(records);
  const sides = inspect(baseline, 'Saturn', 'Jupiter');
  assert.deepEqual(sides, {
    left: { status: 'found', value: saturn, provenance: [['fixture', 'pair:fixture.saturn']] },
    right: { status: 'found', value: jupiter, provenance: [['fixture', 'pair:fixture.jupiter.a'], ['archive', 'pair:fixture.jupiter.b']] },
  });
  assert.equal(baseline.reply, `Saturn: ${saturn}\nJupiter: ${jupiter}`);

  const swapped = await runTurn(records.slice().reverse(), {
    question: 'Compare Jupiter and Saturn', map: syntax.replace('conjunct=$x1 conjunct=$x3', 'conjunct=$x3 conjunct=$x1'),
  });
  assert.deepEqual(inspect(swapped, 'Jupiter', 'Saturn'), { left: sides.right, right: sides.left });
  assert.equal(swapped.reply, `Jupiter: ${jupiter}\nSaturn: ${saturn}`);

  const intervention = await runTurn(records.map((record) => record.replace(jupiter, alternate)));
  assert.deepEqual(inspect(intervention, 'Saturn', 'Jupiter'), {
    left: sides.left, right: { ...sides.right, value: alternate },
  });
  assert.equal(intervention.reply, `Saturn: ${saturn}\nJupiter: ${alternate}`);
});

test('comparison reports missing, ambiguous, and unavailable operands in the corresponding roles', async () => {
  const missing = await runTurn([saturnRow, criterion]);
  const partial = inspect(missing, 'Saturn', 'Jupiter');
  assert.equal(partial.left.value, saturn);
  assert.deepEqual(partial.right, { status: 'missing', value: undefined, provenance: [] });
  assert.equal(missing.reply, `I could not complete the comparison.\nSaturn: ${saturn}\nJupiter: I could not find a result in the available sources.`);

  const ambiguous = await runTurn([saturnRow, jupiterRow, row('fixture.jupiter.b', 'Jupiter', alternate)]);
  assert.deepEqual(inspect(ambiguous, 'Saturn', 'Jupiter'), {
    left: partial.left,
    right: { status: 'ambiguous', value: undefined, provenance: [['fixture', 'pair:fixture.jupiter.a'], ['fixture', 'pair:fixture.jupiter.b']] },
  });
  assert.equal(ambiguous.reply, `I could not complete the comparison.\nSaturn: ${saturn}\nJupiter: I found more than one match. Which one did you mean?`);

  const unavailable = await runTurn([], { unavailable: true });
  const absent = { status: 'unavailable', value: undefined, provenance: [] };
  assert.deepEqual(inspect(unavailable, 'Saturn', 'Jupiter'), { left: absent, right: absent });
  assert.equal(unavailable.reply, 'I could not complete the comparison.\nSaturn: I could not access the sources for this result.\nJupiter: I could not access the sources for this result.');
});

test('comparison with the same entity preserves two independently bound roles', async () => {
  const same = await runTurn([saturnRow], {
    question: 'Compare Saturn and Saturn', map: syntax.replace('head="Jupiter"', 'head="Saturn"'),
  });
  const roles = inspect(same, 'Saturn', 'Saturn');
  assert.deepEqual(roles.left, { status: 'found', value: saturn, provenance: [['fixture', 'pair:fixture.saturn']] });
  assert.deepEqual(roles.right, roles.left);
  const results = parseSop(same.stages.find(({ name }) => name === 'tool_execution').output);
  const evidence = one(results, 'kb.record');
  assert.equal(evidence.id, 'fixture.saturn');
  assert.deepEqual(ofType(results, 'tool.result').map((wire) => attrValues(wire, 'evidence')), [[evidence.id], [evidence.id]]);
  assert.equal(same.reply, `Saturn: ${saturn}\nSaturn: ${saturn}`);
});

test('comparison with an explicit criterion does not route to description lookups', async () => {
  const qualified = await runTurn([saturnRow, jupiterRow, criterion], {
    question: 'Compare Saturn and Jupiter by mass',
    map: syntax.replace('complement=$x2', 'complement=$x2 modifier="by mass"'),
  });
  assert.equal(qualified.meta.status, 'unsupported');
  for (const stage of ['syntax_to_semantics', 'expression_analysis', 'expression_validation',
    'syntax_to_plan', 'plan_refinement', 'plan_to_tool']) {
    assert.equal(qualified.stages.find(({ name }) => name === stage).outputCount, 0, stage);
  }
});
