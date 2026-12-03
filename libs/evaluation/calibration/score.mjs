import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const key = read('../../../.cache/circuit-judge-calibration/key.json');
const reviewedPacket = '2ae3f2b0d5a301940185c10a6f91e74f8301da5c9de51b522e556ee5abb9372e';
assert.equal(key.packetDigest, reviewedPacket, 'These reviews apply only to the original packet');
for (const judge of ['luna', 'sol']) {
  const rows = read('./' + judge + '.json');
  const byId = new Map(rows.map(item => [item.case_id, item]));
  assert.equal(rows.length, key.cases.length);
  assert.equal(byId.size, rows.length);
  const byTask = {};
  for (const item of key.cases) {
    const review = byId.get(item.case_id);
    assert.ok(review?.rationale?.trim());
    assert.ok(['A','B','equivalent','insufficient_evidence'].includes(review.choice));
    const counts = byTask[item.kind] ??= { correct: 0, total: 0 };
    counts.total++;
    if (review.choice === item.expected) counts.correct++;
  }
  console.log(JSON.stringify({ judge, packetDigest: reviewedPacket, byTask }));
}
