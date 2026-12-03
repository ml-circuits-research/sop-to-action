import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { preserveSemanticGoals, refinePlanningGoals } from '../../src/index.mjs';
import { digest, readCases as readA3Cases } from '../goal-continuity/fixtures.mjs';
import { verifyContinuity } from '../goal-continuity/oracle.mjs';
import { readCases } from './fixtures.mjs';
import { verifyControl, verifyRefinement } from './oracle.mjs';
import { controlledA3, controls, openPinnedStore, specification, sqliteDigest } from './sqlite-controls.mjs';

const { values } = parseArgs({ options: { 'verify-chain': { type: 'boolean' }, 'verify-sqlite': { type: 'boolean' } } });
const officialA3 = new Map(readA3Cases().map(fixture => [fixture.filename, fixture]));
assert.equal(officialA3.size, 108);
const pinnedStore = values['verify-sqlite'] ? await openPinnedStore() : undefined;
const rows = readCases();
const inventory = new Set(officialA3.keys());
const controlsSeen = new Set();
const hash = createHash('sha256');
const counts = () => ({
  turns: 0, obligations: 0, refined: 0, pending: 0, steps: 0, subgoals: 0, blockers: 0, edgeJoins: 0,
  inputOutcomes: {}, outcomes: {}, reasons: {},
});
const summary = { official: counts(), sqlite: counts() };
const byPool = {};
const resultsByControl = {};
function bump(target, key, value = 1) {
  target[key] = (target[key] ?? 0) + value;
}

try {
  for (const { filename, document, source, wires } of rows) {
    try {
      if (source.kind === 'official') {
        assert.ok(inventory.delete(source.a3Fixture), 'Unknown or repeated A3 source fixture');
        const fixture = officialA3.get(source.a3Fixture);
        assert.equal(source.a3FixtureDigest, digest(fixture.document), 'A3 fixture identity changed');
        assert.equal(source.pool, fixture.item.pool);
        if (values['verify-chain']) {
          const reproduced = preserveSemanticGoals(fixture.wires);
          verifyContinuity(fixture.wires, reproduced);
          assert.deepEqual(reproduced.circuit.wires, wires, 'A3 handoff differs from frozen A4 input');
          verifyRefinement(reproduced.circuit.wires, refinePlanningGoals(reproduced.circuit));
        }
      } else {
        assert.ok(!controlsSeen.has(source.control));
        assert.equal(source.sqliteDigest, sqliteDigest);
        controlsSeen.add(source.control);
        if (pinnedStore) {
          const reproduced = controlledA3(specification(source.control), pinnedStore);
          assert.deepEqual(reproduced.circuit.wires, wires, 'Pinned SQLite A3 evidence differs from frozen A4 input');
          verifyRefinement(reproduced.circuit.wires, refinePlanningGoals(reproduced.circuit));
        }
      }
      const frozen = structuredClone(wires);
      const result = refinePlanningGoals(wires);
      const row = verifyRefinement(frozen, result);
      assert.deepEqual(wires, frozen, 'A4 mutated its input');
      if (source.kind === 'sqlite') {
        const control = specification(source.control);
        verifyControl(row, control);
        resultsByControl[source.control] = { inputAssessment: control.assessment, permitsRead: control.permitsRead !== false
          && control.assessment === 'supported', ...row };
      }
      const group = source.kind === 'official' ? [summary.official, byPool[source.pool] ??= counts()] : [summary.sqlite];
      for (const item of group) {
        item.turns++;
        bump(item.inputOutcomes, row.inputStatus);
        bump(item.outcomes, row.status);
        for (const slot of ['obligations', 'refined', 'pending', 'steps', 'subgoals', 'blockers', 'edgeJoins']) item[slot] += row[slot];
        for (const [reason, amount] of Object.entries(row.reasons)) bump(item.reasons, reason, amount);
      }
      hash.update(filename).update('\0').update(document).update('\0');
    } catch (error) {
      throw new Error(filename + ': ' + error.message, { cause: error });
    }
  }
  assert.equal(inventory.size, 0, 'Missing official handoffs');
  assert.deepEqual(controlsSeen, new Set(controls.map(control => control.name)));
} finally {
  pinnedStore?.close();
}
console.log(JSON.stringify({
  fixtureDigest: hash.digest('hex'), verifiedA3Chain: Boolean(values['verify-chain']),
  verifiedSqliteChain: Boolean(pinnedStore), summary, byPool, controls: resultsByControl,
}, null, 2));
