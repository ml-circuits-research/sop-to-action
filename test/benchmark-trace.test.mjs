import assert from 'node:assert/strict';
import test from 'node:test';
import { checkFixedTurn, readFixedPool } from '../eval/fixed.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';

const caseId = 'museum-label-research';
const turnNumber = 1;
const question = 'What is Guernica?';

// Exact SOP returned by the live BrainVSS reader for the benchmark turn.
const syntax = [
  '@x0 syntax.nominal head="What"',
  '@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2',
  '@x2 syntax.nominal head="Guernica"',
].join('\n');

// The benchmark independently requires "Picasso" and "painting". These
// in-memory records are test inputs with synthetic provenance.
const description = '@fixture.guernica kb.record label="Guernica" relation=description value="Guernica is a painting by Pablo Picasso." source=fixture source_id="museum:description"';
const decoy = '@fixture.date kb.record label="Guernica" relation=year value="1937" source=fixture source_id="museum:year"';

async function runTurn(records) {
  const synthesizer = await createSynthesizer({
    storage: 'memory',
    records: parseSop(records.join('\n')),
    nluReader: {
      name: 'captured-brainvss',
      parse() { assert.fail('Expected the captured BrainVSS syntax override'); },
    },
  });
  try {
    return await synthesizer.createSession().turn(question, { captureStages: true, syntaxSopOverride: syntax });
  } finally {
    await synthesizer.close();
  }
}

function one(wires, type) {
  const matches = wires.filter((wire) => wire.type === type);
  assert.equal(matches.length, 1, `Expected one ${type}`);
  return matches[0];
}

function inspect(turn, status, template) {
  assert.equal(turn.meta.status, status);
  assert.deepEqual(turn.stages.map(({ name, status }) => [name, status]), [
    ['source_analysis', 'quiescent'],
    ['syntax_to_semantics', 'quiescent'],
    ['expression_analysis', 'quiescent'], ['expression_validation', 'quiescent'],
    ['syntax_to_plan', 'quiescent'],
    ['plan_refinement', 'quiescent'],
    ['plan_to_tool', 'quiescent'],
    ['tool_execution', 'quiescent'], ['effect_verification', 'quiescent'],
    ['result_to_reply', 'quiescent'],
    ['realization', 'quiescent'],
    ['session_export', 'quiescent'],
  ]);
  const {
    syntax_to_plan: goals, plan_refinement: steps, plan_to_tool: calls,
    tool_execution: results, result_to_reply: renders, realization: replies,
  } = Object.fromEntries(turn.stages.map(({ name, output }) => [name, parseSop(output)]));
  const goal = one(goals, 'plan.goal');
  assert.deepEqual(['source', 'label', 'relation'].map((key) => attrFirst(goal, key)), ['x1', 'Guernica', 'description']);

  const step = one(steps, 'plan.step');
  assert.deepEqual(['goal', 'method', 'operation', 'label', 'relation'].map((key) => attrFirst(step, key)),
    [goal.id, 'method.lookup', 'lookup', 'Guernica', 'description']);
  assert.deepEqual(attrValues(one(calls, 'tool.lookup'), 'input'), [step.id]);

  const result = one(results, 'tool.result');
  assert.deepEqual(['step', 'status', 'label', 'relation'].map((key) => attrFirst(result, key)),
    [step.id, status, 'Guernica', 'description']);
  assert.deepEqual(attrValues(one(renders, 'cnl.render'), 'input'), [result.id, template]);

  const reply = one(replies, 'chat.reply');
  assert.deepEqual(['source', 'template', 'result', 'text'].map((key) => attrFirst(reply, key)),
    [result.id, template, status, turn.reply]);
  return { result, records: results.filter((wire) => wire.type === 'kb.record') };
}

test('the Guernica benchmark turn follows its description evidence through all wire stages', async () => {
  const benchmark = readFixedPool().cases.find(({ id }) => id === caseId);
  assert.equal(benchmark?.turns[turnNumber - 1], question);

  const baseline = await runTurn([description, decoy]);
  const found = inspect(baseline, 'found', 'template.value');
  const evidence = one(found.records, 'kb.record');
  assert.equal(evidence.id, 'fixture.guernica');
  assert.deepEqual(['label', 'relation', 'source', 'source_id'].map((key) => attrFirst(evidence, key)),
    ['Guernica', 'description', 'fixture', 'museum:description']);
  assert.deepEqual(attrValues(found.result, 'evidence'), [evidence.id]);
  assert.equal(attrFirst(found.result, 'value'), attrFirst(evidence, 'value'));
  assert.equal(baseline.reply, 'Guernica is a painting by Pablo Picasso.');
  assert.deepEqual(checkFixedTurn(benchmark, turnNumber, baseline.reply, []).map(({ ok }) => ok), [true, true]);

  const withoutDescription = await runTurn([decoy]);
  const missing = inspect(withoutDescription, 'missing', 'template.missing');
  assert.deepEqual(missing.records, []);
  assert.deepEqual(attrValues(missing.result, 'evidence'), []);
  assert.deepEqual(attrValues(missing.result, 'value'), []);
  assert.equal(withoutDescription.reply, 'I have no indexed description for Guernica.');
});
