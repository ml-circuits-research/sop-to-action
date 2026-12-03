import assert from 'node:assert/strict';

const family = new Map([['number_words', 'word'], ['number_sentences', 'sentence']]);
const comparatorNames = new Set(['at_least', 'greater_than', 'at_most', 'less_than']);
const counters = () => ({ denominator: 0, licensedGoals: 0, featureHits: 0 });

function equalAmount(actual, expected) {
  return typeof actual === 'string' && /^\d+$/u.test(actual) && BigInt(actual) === BigInt(expected);
}

export function scoreQuantities(outcomes, labels) {
  const byFeature = Object.fromEntries([...family.keys()].map(name => [name, { ...counters(), byComparator: {} }]));
  const seen = new Set();
  for (const { id, promptDigest, name, expected } of labels) {
    assert.equal(expected.value, family.get(name), 'Invalid feature unit');
    assert.ok(Number.isSafeInteger(expected.amount) && expected.amount >= 0, 'Invalid expected amount');
    assert.ok(expected.dimension === 'exact_quantity' ? expected.comparator === undefined
      : expected.dimension === 'bounded_quantity' && comparatorNames.has(expected.comparator), 'Invalid expected comparator');
    const actual = outcomes.get(id);
    assert.equal(actual?.promptDigest, promptDigest, 'Offline quantity label must match the fixture hash');
    const key = JSON.stringify([id, name, expected.comparator, expected.amount]);
    assert.ok(!seen.has(key), 'Repeated benchmark quantity instance');
    seen.add(key);
    const hit = actual.candidates.some(candidate =>
      candidate.dimension === expected.dimension && candidate.value === expected.value
      && candidate.comparator === expected.comparator && equalAmount(candidate.amount, expected.amount));
    const feature = byFeature[name];
    const comparator = expected.comparator ?? 'exact';
    for (const counts of [feature, feature.byComparator[comparator] ??= counters()]) {
      counts.denominator++;
      counts.licensedGoals += Number(actual.licensedGoal);
      counts.featureHits += Number(hit);
    }
  }
  return byFeature;
}
