import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { formatSop, parseSop } from '../../kernel/src/sop.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { executeWaves, replayWaves } from '../../kernel/src/wave-executor.mjs';
import { auditWaveExecution } from '../../kernel/src/wave-proof.mjs';
import { executeArithmetic } from '../src/arithmetic.mjs';

const schema = fileURLToPath(new URL('../../../knowledge/schema/execution/arithmetic.sop', import.meta.url));
const validator = new SchemaValidator([schema]);
const registry = new Map([['tool.arithmetic', { execute: executeArithmetic }]]);

function run(source) {
  const input = parseSop(source);
  assert.deepEqual(validator.validate(input, { strictUnknownTypes: true }).violations, []);
  const execution = executeWaves(input, registry);
  assert.equal(execution.status, 'quiescent');
  assert.deepEqual(
    validator.validate(execution.wires.filter(wire => wire.type !== 'exec.receipt'), { strictUnknownTypes: true }).violations,
    [],
  );
  assert.deepEqual(replayWaves(input, execution.waves), execution.wires);
  const proof = auditWaveExecution({ input, execution, trackOutputs: ['answer'] });
  assert.equal(proof.outputsAttributable, true);
  assert.equal(proof.firedInputsReady, true);
  assert.equal(proof.outputLineage.answer.status, 'attributed');
  const root = execution.wires.find(wire => wire.id === 'answer');
  return { execution, result: formatSop([root]).trim() };
}

test('arithmetic activations execute in dependency order and compose a percentage exactly', () => {
  const { result, execution } = run(`
@final tool.arithmetic op=multiply input=$percentage input=$total output=$answer root=true
@rate tool.arithmetic op=divide input=$percent input=$hundred output=$percentage
@read_total tool.arithmetic op=literal literal="1250.50" output=$total
@read_hundred tool.arithmetic op=literal literal="100" output=$hundred
@read_percent tool.arithmetic op=literal literal="2.5" output=$percent
@answer tool.arithmetic_value status=pending root=true
@percentage tool.arithmetic_value status=pending
@total tool.arithmetic_value status=pending
@hundred tool.arithmetic_value status=pending
@percent tool.arithmetic_value status=pending
`);
  assert.equal(result, '@answer tool.arithmetic_value source=$final root=true status=found numerator=2501 denominator=80 value="31.2625"');
  assert.deepEqual(execution.waves.map(({ firings }) => firings.map(({ id }) => id)), [
    ['read_hundred', 'read_percent', 'read_total'],
    ['rate'],
    ['final'],
  ]);
});

function binary(op, x, y) {
  return run(`
@left tool.arithmetic op=literal literal=${JSON.stringify(x)} output=$a
@right tool.arithmetic op=literal literal=${JSON.stringify(y)} output=$b
@final tool.arithmetic op=${op} input=$a input=$b output=$answer root=true
@a tool.arithmetic_value status=pending
@b tool.arithmetic_value status=pending
@answer tool.arithmetic_value status=pending
`).result;
}

test('arithmetic preserves exact large integers, signed decimals, and nonterminating quotients', () => {
  assert.match(binary('add', '9007199254740993', '2'), / value="9007199254740995"$/u);
  assert.match(binary('subtract', '-.125', '0.25'), / numerator=-3 denominator=8 value="-0.375"$/u);
  assert.match(binary('divide', '4', '-6'), / numerator=-2 denominator=3 value="-2\/3"$/u);
  assert.match(binary('add', '-0.00', '0'), / numerator=0 denominator=1 value="0"$/u);
});

test('arithmetic produces typed failures for invalid input, division by zero, and bounds', () => {
  assert.match(binary('add', '2e2', '1'), / status=invalid$/u);
  assert.match(binary('divide', '5', '-0.0'), / status=division_by_zero$/u);
  assert.match(binary('multiply', '9'.repeat(257), '1'), / status=limit$/u);
  const { result } = run(`
@final tool.arithmetic op=add input=$a output=$answer root=true
@left tool.arithmetic op=literal literal="1" output=$a
@a tool.arithmetic_value status=pending
@answer tool.arithmetic_value status=pending
`);
  assert.match(result, / status=invalid$/u);
});

test('arithmetic bounds reduced intermediate values', () => {
  const { result } = run(`
@first tool.arithmetic op=literal literal="${'9'.repeat(256)}" output=$a
@square tool.arithmetic op=multiply input=$a input=$a output=$b
@final tool.arithmetic op=multiply input=$a input=$b output=$answer root=true
@a tool.arithmetic_value status=pending
@b tool.arithmetic_value status=pending
@answer tool.arithmetic_value status=pending
`);
  assert.match(result, / status=limit$/u);
});

test('the scheduler independently bounds uncompiled activation graphs', () => {
  const stages = Array.from({ length: 33 }, (_, depth) =>
    `@add.${depth} tool.arithmetic op=add input=$value.${depth} input=$value.0 output=$value.${depth + 1}
@value.${depth + 1} tool.arithmetic_value status=pending`);
  const input = parseSop(`
@one tool.arithmetic op=literal literal="1" output=$value.0
@value.0 tool.arithmetic_value status=pending
${stages.join('\n')}
`);
  const execution = executeWaves(input, registry, { maxWaves: 32, maxFirings: 128 });
  assert.equal(execution.status, 'limit');
  assert.equal(execution.diagnostics.bound, 'waves');
  assert.deepEqual(execution.pending, ['add.31', 'add.32']);
  assert.deepEqual(replayWaves(input, execution.waves), execution.wires);
});
