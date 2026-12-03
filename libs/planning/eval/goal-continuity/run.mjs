import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { preserveSemanticGoals } from '../../src/index.mjs';
import { features, perPool, pools, readCases, seed } from './fixtures.mjs';
import { verifyContinuity } from './oracle.mjs';

const { values } = parseArgs({ options: { 'verify-chain': { type: 'boolean' } } });
const chain = values['verify-chain'] ? await import('./source.mjs') : null;
const cases = readCases();
assert.equal(cases.length, perPool * pools.length);
const sums = () => ({
  fixtures: 0, goal_hypotheses: 0, no_licensed_goal: 0, missing_syntax: 0,
  goals: 0, groups: 0, composite: 0, gaps: 0, alternatives: 0, demands: 0,
  ownedConstraints: 0, sites: 0, options: 0, preferences: 0, roles: 0, roleAlternatives: 0,
  relationScopes: 0, relationAssessments: 0, relationRequests: 0, relationReceipts: 0, relationEvidence: 0, features: {},
});
const all = sums();
const byPool = Object.fromEntries(pools.map(pool => [pool, sums()]));
const hash = createHash('sha256');
for (const { item, filename, document, wires } of cases) {
  try {
    const frozen = structuredClone(wires);
    const result = preserveSemanticGoals(wires);
    const { status, ...counts } = verifyContinuity(frozen, result);
    assert.deepEqual(wires, frozen, 'A3 mutated its input');
    if (chain) {
      const upstream = chain.readSource(item.pool, item.filename);
      assert.deepEqual(chain.sourceIdentity(upstream, item.filename), item, 'Frozen native source identity changed');
      const fresh = chain.semanticInput(upstream).circuit;
      assert.deepEqual(fresh.wires, frozen, 'Reconstructed A2 circuit differs from the frozen A3 input');
      verifyContinuity(frozen, preserveSemanticGoals(fresh));
    }
    for (const summary of [all, byPool[item.pool]]) {
      summary.fixtures++;
      summary[status]++;
      for (const [key, count] of Object.entries(counts)) summary[key] += count;
      for (const feature of features(wires)) summary.features[feature] = (summary.features[feature] ?? 0) + 1;
    }
    hash.update(filename).update('\0').update(document).update('\0');
  } catch (error) {
    throw new Error(filename + ': ' + error.message, { cause: error });
  }
}
for (const pool of pools) assert.equal(byPool[pool].fixtures, perPool);
console.log(JSON.stringify({ seed, verifiedChain: Boolean(chain), fixtureDigest: hash.digest('hex'), all, byPool }, null, 2));
