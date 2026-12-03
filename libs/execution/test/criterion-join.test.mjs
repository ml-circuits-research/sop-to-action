import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop, readVal } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const { validator, program } = compileWireProgram(undefined, 'result_to_reply');
const [selection] = program;
const { program: [realization] } = compileWireProgram(undefined, 'realization');

const input = parseSop(`
@request syntax.clause form=imperative verb="Compare"
@goal plan.goal source=$request relation=country label="Alpha" right_label="Beta"
@method plan.method operation=lookup relation=country limit=8
@left plan.step goal=$goal method=$method operation=lookup label="Alpha" relation=country limit=8
@right plan.step goal=$goal method=$method operation=lookup label="Beta" relation=country limit=8
@pair plan.pair goal=$goal left=$left right=$right criterion=country
@left-source kb.record label="Alpha" relation=country value="Example" source=fixture source_id="alpha"
@right-source kb.record label="Beta" relation=country value="Example" source=fixture source_id="beta"
`);

function execute({ stage, registry, defaults, limits }, wires) {
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const run = executeWireStage([...wires, ...defaults], stage, registry, { ...limits, schemas });
  assert.equal(run.status, 'quiescent');
  return run;
}

function result(role, label, status, term, value) {
  const fields = [
    `@${role}-result tool.result step=$${role} label=${JSON.stringify(label)} relation=country status=${status}`,
  ];
  if (status === 'found' || status === 'ambiguous') fields.push(`evidence=$${role}-source`);
  if (term !== undefined) fields.push(`term=${JSON.stringify(term)}`);
  if (value !== undefined) fields.push(`value=${JSON.stringify(value)}`);
  return fields.join(' ');
}

const first = 'https://example.org/country/1';
const second = 'https://example.org/country/2';
const left = result('left', 'Alpha', 'found', first, 'Example');

function compare(left, right, expected, statuses) {
  const selected = execute(selection, [...input, ...parseSop(`${left}\n${right}`)]);
  const [comparison] = selected.outputs.filter((wire) => wire.type === 'cnl.comparison');
  assert.ok(comparison);
  assert.equal(selected.outputs.length, 2);
  assert.equal(attrFirst(comparison, 'criterion'), 'country');
  const { kind, v: outcome } = readVal(comparison.attrs.outcome[0]);
  assert.equal(kind, 'atom');
  assert.equal(outcome, expected);
  assert.deepEqual(['left_status', 'right_status'].map((slot) => attrFirst(comparison, slot)), statuses);
  for (const [index, role] of ['left', 'right'].entries()) {
    const resultId = attrFirst(comparison, `${role}_result`);
    assert.equal(resultId, `${role}-result`);
    const source = selected.wires.find(({ id }) => id === resultId);
    const evidence = ['found', 'ambiguous'].includes(statuses[index]) ? [`${role}-source`] : [];
    assert.deepEqual(attrValues(source, 'evidence'), evidence);
  }
  const [reply] = execute(realization, selected.wires).outputs;
  assert.equal(attrFirst(reply, 'source'), comparison.id);
  assert.equal(attrFirst(reply, 'result'), expected === 'INCOMPLETE' ? 'incomplete' : 'found');
  return attrFirst(reply, 'text');
}

test('criterion equality follows the canonical term even when display values differ', () => {
  assert.equal(compare(left, result('right', 'Beta', 'found', first, 'Example Republic'), 'SAME', ['found', 'found']),
    'The country is the same.\nAlpha: Example\nBeta: Example Republic');
});

test('criterion inequality follows the canonical term even when display values coincide', () => {
  assert.equal(compare(left, result('right', 'Beta', 'found', second, 'Example'), 'DIFFERENT', ['found', 'found']),
    'The country is different.\nAlpha: Example\nBeta: Example');
});

test('criterion comparison reports missing, ambiguous, and unavailable results in their own roles', () => {
  const wording = new Map([
    ['missing', 'I have no indexed result.'],
    ['ambiguous', 'Several indexed matches were found. Which one did you mean?'],
    ['unavailable', 'The knowledge index is unavailable.'],
  ]);
  for (const [status, phrase] of wording) {
    const right = result('right', 'Beta', status);
    assert.equal(compare(left, right, 'INCOMPLETE', ['found', status]),
      `I could not complete the country comparison.\nAlpha (found): Example\nBeta (${status}): ${phrase}`);
    assert.equal(compare(result('left', 'Alpha', status), right, 'INCOMPLETE', [status, status]),
      `I could not complete the country comparison.\nAlpha (${status}): ${phrase}\nBeta (${status}): ${phrase}`);
  }
});

test('criterion comparison requires canonical terms even when both values are available', () => {
  const right = result('right', 'Beta', 'found', undefined, 'Example');
  assert.equal(compare(left, right, 'INCOMPLETE', ['found', 'found']),
    'I could not complete the country comparison.\nAlpha (found): Example\nBeta (found): Example');
});

test('equal object IDs for different properties cannot establish a criterion match', () => {
  const right = result('right', 'Beta', 'found', first, 'Example').replace('relation=country', 'relation=birthplace');
  compare(left, right, 'INCOMPLETE', ['found', 'found']);
});
