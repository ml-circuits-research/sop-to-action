import assert from 'node:assert/strict';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../src/interpret-goals.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';

const source = await loadNativeDialogues();
const expected = new Map();
// Reviewed output forms by one-based ordinal in the frozen syntax replay.
for (const [value, ordinals] of [
  ['word', [41, 42, 43, 96, 98, 117, 137, 147, 185, 204, 205, 260, 261, 262, 296, 311, 320, 338, 339]],
  ['yes_no', [43, 95, 97, 114, 115, 137, 145, 146, 151, 152, 154, 158, 185, 204, 205, 304, 306, 318, 319, 338]],
  ['numeric', [226]],
]) {
  for (const ordinal of ordinals) {
    if (!expected.has(ordinal)) expected.set(ordinal, []);
    expected.get(ordinal).push(value);
  }
}
const distractors = new Set([10, 36, 39, 50, 60, 80, 190, 419, 430, 502, 579, 668, 669, 670, 674, 732, 862, 1207]);
// These readings do not expose the supported grammatical relation.
const unsupportedForms = new Set([224, 788, 860]);
const totals = { turns: 0, grouped: 0, groupsWithReadings: 0, readings: 0, word: 0, yes_no: 0, numeric: 0,
  multiplePossibleTargets: 0, reviewedPositive: 0, reviewedDistractor: 0, reviewedUnsupported: 0 };
const additionalReadings = [];
for (const { rows } of source.conversations) {
  for (const { parse } of rows) {
    const ordinal = ++totals.turns;
    const result = interpretSemanticGoals(parseSop(parse.sop));
    const group = result.circuit.get(field(result.outcome, 'goal_group'));
    if (group) totals.grouped++;
    const readings = result.responseConstraints;
    if (readings.length) totals.groupsWithReadings++;
    totals.readings += readings.length;
    if (expected.has(ordinal)) {
      assert.deepEqual(readings.map(wire => field(wire, 'value')).sort(), expected.get(ordinal).sort(), 'ordinal ' + ordinal);
      totals.reviewedPositive++;
    } else if (readings.length) additionalReadings.push(ordinal);
    if (distractors.has(ordinal)) {
      assert.ok(group, 'reviewed distractor must have several independent roots');
      assert.equal(readings.length, 0, 'distractor ordinal ' + ordinal);
      totals.reviewedDistractor++;
    }
    if (unsupportedForms.has(ordinal)) {
      assert.equal(readings.length, 0, 'unsupported ordinal ' + ordinal);
      totals.reviewedUnsupported++;
    }
    for (const reading of readings) {
      const source = field(reading, 'source');
      const targets = attrValues(reading, 'target');
      const members = attrValues(group, 'goal');
      assert.equal(field(group, 'status'), 'relationship_unresolved');
      assert.equal(field(reading, 'group'), group.id);
      assert.ok(members.includes(source));
      assert.ok(targets.length && targets.every(id => id !== source && members.includes(id)));
      assert.equal(field(result.circuit.get(source), 'clause'), field(reading, 'clause'));
      assert.equal(field(reading, 'scope'), targets.length === 1 ? 'single_possible_target' : 'multiple_possible_targets');
      if (targets.length > 1) totals.multiplePossibleTargets++;
      const value = field(reading, 'value');
      if (['word', 'yes_no', 'numeric'].includes(value)) totals[value]++;
      if (expected.has(ordinal) && value === 'word') assert.equal(field(reading, 'amount'), '1');
    }
  }
}
assert.equal(totals.reviewedPositive, expected.size);
assert.equal(totals.reviewedDistractor, distractors.size);
assert.equal(totals.reviewedUnsupported, unsupportedForms.size);
console.log(JSON.stringify({ corpus: 'frozen native dialogue replay', ...totals, additionalReadings }, null, 2));
