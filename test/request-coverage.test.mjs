import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { suppliedNominalOperationCases } from '../eval/stages/supplied-nominal-operation-cases.mjs';
import { runStageCase } from '../eval/stages/run.mjs';

function execute(id) {
  const fixture = suppliedNominalOperationCases.find(row => row.id.endsWith('/' + id));
  assert.ok(fixture, id);
  const result = runStageCase(fixture, { captureExecution: true });
  assert.ok(result.passed, result.error);
  return result.execution;
}

test('one closed frame accounts for actual source, quantity, and preservation roles', () => {
  const execution = execute('coverage-composes-count-and-preservation');
  const [goal] = execution.outputs;
  const coverage = execution.wires.find(wire => wire.id === attrFirst(goal, 'coverage'));
  assert.equal(coverage?.type, 'sem.request_coverage');
  assert.equal(attrFirst(coverage, 'complete'), 'true');
  const used = attrValues(coverage, 'used');
  const original = execution.wires.filter(wire => wire.type.startsWith('syntax.')).map(({ id }) => id);
  assert.deepEqual(new Set(used), new Set(original));
  const roles = attrValues(coverage, 'use').map(id => execution.wires.find(wire => wire.id === id));
  assert.deepEqual(new Set(roles.map(use => attrFirst(use, 'role'))), new Set(['frame', 'output', 'preservation']));
  assert.ok(roles.every(use => attrFirst(use, 'frame') === attrFirst(coverage, 'frame')));
  const quantity = execution.wires.find(wire => wire.id === attrFirst(goal, 'quantity'));
  assert.equal(attrFirst(quantity, 'edge'), 'amount_link');
  assert.equal(attrFirst(quantity, 'policy'), 'supplied.operation.described_bullet_list');
  assert.equal(attrFirst(quantity, 'marker_policy'), 'supplied.operation.external_quantity_markers');
  assert.equal(attrFirst(goal, 'count'), '2');
});

test('uncovered obligations retain exact original nodes and leave no goal', () => {
  for (const [name, nodes] of [
    ['coverage-retains-unlicensed-audience', ['audience', 'for']],
    ['conflicting-embedded-and-after-source-counts-leave-residual', ['amount', 'amount_link']],
    ['coverage-does-not-cover-unknown-words-in-count', ['amount', 'amount_link', 'artifact']],
  ]) {
    const execution = execute(name);
    assert.deepEqual(execution.outputs, [], name);
    const [coverage] = execution.wires.filter(wire => wire.type === 'sem.request_coverage');
    assert.equal(attrFirst(coverage, 'complete'), undefined, name);
    const residuals = execution.wires.filter(wire => wire.type === 'sem.request_residual');
    assert.deepEqual(new Set(residuals.map(wire => attrFirst(wire, 'node'))), new Set(nodes), name);
    assert.ok(residuals.every(wire => attrFirst(wire, 'coverage') === coverage.id), name);
  }
});

test('coordination remains a residual even when the endpoints already have roles', () => {
  const execution = execute('coordination-over-owned-nodes-blocks-nominal-reshape');
  assert.deepEqual(execution.outputs, []);
  const candidate = execution.wires.find(wire => wire.type === 'ground.supplied_directive_candidate');
  const directive = execution.wires.find(wire => wire.id === attrFirst(candidate, 'evidence'));
  assert.deepEqual(attrValues(directive, 'pending_coordination'), ['endpoints']);
  assert.ok(execution.wires.some(wire => wire.type === 'sem.supplied_nominal_operation'));
  assert.ok(!execution.wires.some(wire => wire.type === 'ground.supplied_directive'));
  const [coverage] = execution.wires.filter(wire => wire.type === 'sem.request_coverage');
  assert.ok(attrValues(coverage, 'used').includes('artifact'));
  assert.ok(attrValues(coverage, 'used').includes('recipient'));
  assert.equal(attrFirst(coverage, 'complete'), undefined);
  assert.deepEqual(execution.diagnosticWires.map(wire => attrFirst(wire, 'node')), ['endpoints']);
});

test('pending local nominal evidence does not authorize a summary or a generic request port', () => {
  const execution = execute('coordinated-nominal-summary-keeps-closed-authority');
  assert.deepEqual(execution.outputs, []);
  assert.ok(execution.wires.some(wire => wire.type === 'sem.supplied_nominal_operation'));
  for (const type of ['ground.supplied_directive', 'ground.extract_request', 'ground.request_ports']) {
    assert.ok(!execution.wires.some(wire => wire.type === type), type);
  }
});
