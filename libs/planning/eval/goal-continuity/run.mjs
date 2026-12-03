import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { preserveSemanticGoals } from '../../src/index.mjs';
import { features, perPool, pools, readCases, seed } from './fixtures.mjs';
import { verifyContinuity } from './oracle.mjs';

const { values } = parseArgs({ options: {
  'verify-chain': { type: 'boolean' }, 'live-chain': { type: 'boolean' }, strategy: { type: 'string' },
} });
const live = Boolean(values['live-chain']);
assert.ok(!live || !values['verify-chain'], 'Choose either exact reproduction or live-chain evaluation');
assert.ok(!values.strategy || live, 'Select an A2 strategy only with --live-chain');
const chain = live || values['verify-chain'] ? await import('./source.mjs') : null;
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
let changedInputs = 0;
const incoming = sums();
function count(summary, wires, status, counts) {
  summary.fixtures++;
  summary[status]++;
  for (const [key, value] of Object.entries(counts)) summary[key] += value;
  for (const feature of features(wires)) summary.features[feature] = (summary.features[feature] ?? 0) + 1;
}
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
      const fresh = chain.semanticInput(upstream, values.strategy).circuit;
      if (live) changedInputs += Number(!isDeepStrictEqual(fresh.wires, frozen));
      else assert.deepEqual(fresh.wires, frozen, 'Reconstructed A2 circuit differs from the frozen A3 input');
      const snapshot = structuredClone(fresh.wires);
      const { status: liveStatus, ...freshCounts } = verifyContinuity(snapshot, preserveSemanticGoals(fresh));
      assert.deepEqual(fresh.wires, snapshot, 'A3 mutated its live input');
      if (live) count(incoming, snapshot, liveStatus, freshCounts);
    }
    for (const summary of [all, byPool[item.pool]]) count(summary, wires, status, counts);
    hash.update(filename).update('\0').update(document).update('\0');
  } catch (error) {
    throw new Error(filename + ': ' + error.message, { cause: error });
  }
}
for (const pool of pools) assert.equal(byPool[pool].fixtures, perPool);
console.log(JSON.stringify({ seed, verifiedChain: Boolean(values['verify-chain']), ...(live && { liveChain: {
  strategy: values.strategy ?? 'default', changedInputs, all: incoming } }), fixtureDigest: hash.digest('hex'), all, byPool }, null, 2));
