import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parseArgs } from 'node:util';
import { parseSop } from '../../../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../../../src/interpret-goals.mjs';
import { scopedCandidates } from '../quality/scoped-candidates.mjs';
import { scoreQuantities } from '../quality/quantity-scores.mjs';

const { values } = parseArgs({ options: { quantities: { type: 'boolean' } } });

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const local = name => readFileSync(new URL(name, import.meta.url));
const { compressedSha256, snapshotSha256, ...expectedBinding } = JSON.parse(local('manifest.json'));
const archive = local('native.json.gz');
assert.equal(sha(archive), compressedSha256);
const bytes = gunzipSync(archive);
assert.equal(sha(bytes), snapshotSha256);
const { pool, binding, rows } = JSON.parse(bytes);
assert.equal(pool, 'ifeval-transfer');
assert.deepEqual(binding, expectedBinding);
const results = new Map();
const data = { turns: 0, native: 0, withGoals: 0, multipleGoals: 0, anyScopedConstraints: 0 };
for (const { id, frames } of rows) {
  assert.equal(frames.length, 1);
  assert.ok(!results.has(id));
  const [{ sop, promptDigest }] = frames;
  const syntax = parseSop(sop ?? '');
  assert.ok(syntax.every(w => w.type.startsWith('syntax.') && w.id !== 'heldout.current'));
  const current = { id: 'heldout.current', type: 'dialogue.current', attrs: { speaker: ['user'], position: ['1'] } };
  const semantic = interpretSemanticGoals([...syntax, current]);
  const candidates = scopedCandidates(semantic);
  results.set(id, { promptDigest, candidates, licensedGoal: semantic.roots.length > 0 });
  data.turns++;
  data.native += Number(syntax.length > 0);
  data.withGoals += Number(semantic.roots.length > 0);
  data.multipleGoals += Number(semantic.roots.length > 1);
  data.anyScopedConstraints += Number(candidates.length > 0);
}
if (values.quantities) {
  const annotations = local('quantity-labels.json');
  const pack = JSON.parse(annotations);
  assert.equal(pack.sourceSha256, '6a85310ca8ce15eff755aa08a3a4ff931c7e273e7515ebb3c492ea85fd8288f2');
  assert.equal(binding.source, pack.preparedSha256);
  console.log(JSON.stringify({
    panel: 'IFEval transfer native word and sentence quantities', snapshotSha256,
    labelSha256: sha(annotations), data, byFeature: scoreQuantities(results, pack.labels),
  }, null, 2));
  process.exit(0);
}
const features = {};
const observations = [];
const annotations = local('labels.json');
const { labels, preparedSha256 } = JSON.parse(annotations);
assert.equal(binding.source, preparedSha256);
for (const { id, promptDigest, expected } of labels) {
  const { candidates, licensedGoal: hasGoal, promptDigest: key } = results.get(id);
  assert.equal(key, promptDigest);
  const match = candidates.some(c => c.dimension === expected.dimension && c.value === expected.value
    && c.amount === (expected.amount === undefined ? undefined : String(expected.amount)));
  const counter = features[expected.value] ??= { instances: 0, withGoal: 0, recovered: 0 };
  counter.instances++;
  counter.withGoal += Number(hasGoal);
  counter.recovered += Number(match);
  observations.push({ id, feature: expected.value, recovered: match });
}
console.log(JSON.stringify({ snapshotSha256, labelSha256: sha(annotations), data, features, observations }, null, 2));
