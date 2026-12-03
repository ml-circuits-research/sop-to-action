import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst as field, attrValues } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { readCases } from '../../../planning/eval/goal-continuity/fixtures.mjs';
import { arms, proposeMemory } from './proposal.mjs';

const pack = fileURLToPath(new URL('../../../../knowledge/data/browser.sqlite', import.meta.url));
const hash = createHash('sha256');
for await (const chunk of createReadStream(pack)) hash.update(chunk);
const sqliteSha256 = hash.digest('hex');
assert.equal(sqliteSha256, '1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84');
const cases = readCases();
const cohortHash = createHash('sha256');
for (const { filename, document } of cases) cohortHash.update(filename).update('\0').update(document).update('\0');
const cohortSha256 = cohortHash.digest('hex');
assert.equal(cohortSha256, 'd2cd38cfe5454f16f3897024c0212ddb41874dbac460f2b06fd8ced7c5fa7957');
assert.equal(cases.length, 108);
const store = openKnowledgeStore({ path: pack });
const outcomes = ['unique', 'tied', 'empty', 'label_budget'];
const capacity = () => ({
  turns: 0, roots: 0, questions: 0, directPorts: 0, candidatePorts: 0, skippedPorts: 0,
  skippedQuestions: 0, goalBudget: 0, issued: 0, unique: 0, tied: 0, empty: 0, label_budget: 0,
  turnsWithAliases: 0, distinctKeys: new Set(),
});
const buckets = new Map();
const id = wire => [field(wire, 'goal'), field(wire, 'nominal'), field(wire, 'slot')].join('\0');
try {
  for (const { item, wires } of cases) {
    const index = new Map(wires.map(wire => [wire.id, wire]));
    const roots = wires.filter(wire => wire.type === 'sem.request_goal');
    const turnOutcome = wires.find(wire => wire.type === 'sem.interpretation_outcome');
    const results = Object.fromEntries(arms.map(arm => [arm, proposeMemory(wires, store, arm)]));
    const broad = new Set(results.all_ports.candidatePorts.map(id));
    assert.ok(results.conservative.candidatePorts.every(wire => broad.has(id(wire))));
    for (const arm of arms) {
      const result = results[arm];
      for (const call of result.calls) {
        const root = index.get(call.goal);
        assert.equal(root?.type, 'sem.request_goal');
        assert.ok(attrValues(turnOutcome, 'goal').includes(root.id));
        const clause = index.get(field(root, 'clause'));
        assert.equal(field(clause, 'form'), 'interrogative');
        assert.ok(['subject', 'complement'].includes(call.slot));
        assert.ok(attrValues(clause, call.slot).includes(call.nominal));
        assert.ok(attrValues(turnOutcome, 'syntax').includes(call.nominal));
        assert.equal(index.get(call.nominal)?.type, 'syntax.nominal');
        assert.ok(outcomes.includes(call.status));
      }
      for (const pool of ['all', item.pool]) {
        if (!buckets.has(pool)) buckets.set(pool, Object.fromEntries(arms.map(name => [name, capacity()])));
        const stats = buckets.get(pool)[arm];
        stats.turns++;
        stats.roots += roots.length;
        stats.questions += result.questions.length;
        stats.directPorts += result.directPorts.length;
        stats.candidatePorts += result.candidatePorts.length;
        stats.skippedPorts += result.directPorts.length - result.candidatePorts.length;
        stats.skippedQuestions += result.questions.filter(question =>
          !result.candidatePorts.some(port => field(port, 'goal') === field(question, 'goal'))).length;
        stats.goalBudget += result.overBudget.length;
        stats.issued += result.calls.length;
        stats.turnsWithAliases += Number(result.calls.some(call => ['unique', 'tied'].includes(call.status)));
        for (const call of result.calls) {
          stats[call.status]++;
          stats.distinctKeys.add(call.key);
        }
      }
    }
  }
} finally {
  store.close();
}
for (const byArm of buckets.values()) {
  for (const stats of Object.values(byArm)) {
    assert.equal(outcomes.reduce((sum, status) => sum + stats[status], 0), stats.issued);
    stats.distinctKeys = stats.distinctKeys.size;
  }
}
console.log(JSON.stringify({ cohortSha256, sqliteSha256, ...Object.fromEntries(buckets) }, null, 2));
