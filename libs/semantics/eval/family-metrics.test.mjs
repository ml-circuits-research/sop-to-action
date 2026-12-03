import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSop } from '../../kernel/src/sop.mjs';
import { inspectCase } from './family-metrics.mjs';

const [role, extra] = parseSop(['@role sem.fixture_role label="Alder"', '@extra sem.fixture_trace'].join('\n'));
const receipt = (criteria, outputs = [], status = 'quiescent') => ({
  passed: true, criteria, outputCount: outputs.length, status, execution: { outputs },
});

test('an exploration direction and an observed wire carry no evidence or suppression credit by themselves', () => {
  const observation = inspectCase({
    resultPolicy: 'exploration', expectation: 'negative', variants: [], signals: [{ expected: '@expected sem.fixture_trace' }],
  }, receipt([], [extra]));
  assert.equal(observation.unchecked, true);
  assert.equal(observation.uncheckedWithOutput, true);
  assert.equal(observation.unscoredOutputWires, 1);
  assert.equal(observation.evidencePassed, false);
  assert.equal(observation.suppressionPassed, false);
});

test('a required binding and a targeted forbidden pattern can both pass on one case', () => {
  const observation = inspectCase({
    resultPolicy: 'constraints', required: '@wanted sem.fixture_role label="Alder"', forbidden: '@forbidden sem.fixture_wrong',
  }, receipt([
    { id: 'required_pattern', status: 'pass', evidence: { witnesses: [role.id] } },
    { id: 'forbidden_pattern', status: 'pass', evidence: { matches: 0 } },
  ], [role, extra]));
  assert.equal(observation.evidencePassed, true);
  assert.equal(observation.forbiddenPassed, true);
  assert.deepEqual([...observation.forbiddenTypes], ['sem.fixture_wrong']);
  assert.equal(observation.unchecked, false);
  assert.equal(observation.unscoredOutputWires, 1);
  assert.equal(observation.empty, false);
});

test('empty alternatives require quiescence to count as passed suppression', () => {
  const gold = { variants: [{ name: 'empty', expected: '' }] };
  assert.equal(inspectCase(gold, receipt([])).emptyPassed, true);
  assert.equal(inspectCase(gold, receipt([], [], 'budget')).emptyPassed, false);
  assert.equal(inspectCase({ ...gold, variants: [...gold.variants, { name: 'allowed', expected: '@allowed sem.fixture_role label="Alder"' }] },
    receipt([])).empty, false);
});

test('absence coverage is inferred from the matched alternative and negative rule firings are observations', () => {
  const gold = {
    variants: [{ name: 'without value', expected: '@wanted sem.fixture_role label="Alder"', absent: { wanted: ['value'] } }],
  };
  const actual = {
    ...receipt([{ id: 'output_bindings', status: 'pass', evidence: { witnesses: [role.id] } }], [role]),
    variant: 'without value',
  };
  actual.execution.waves = [{ firings: [{ evidence: [{ rule: 'guarded' }, { rule: 'untracked' }] }] }];
  const observation = inspectCase(gold, actual, new Set(['guarded']));
  assert.deepEqual([...observation.absenceTypes], ['sem.fixture_role']);
  assert.deepEqual([...observation.guardedRulesFired], ['guarded']);
  assert.equal(observation.suppressionPassed, true);
  assert.equal(observation.unscoredOutputWires, 0);
});
