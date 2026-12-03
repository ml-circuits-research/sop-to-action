import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { interpretSemanticGoals } from '../../src/index.mjs';
import { readFixture } from '../official-benchmarks/fixtures.mjs';
import { measure } from '../syntax-only/audit.mjs';
import { verifyContext } from '../native-session/audit.mjs';

const official = new URL('../official-benchmarks/', import.meta.url);
const pools = new Map([['mtbench', 160], ['ifeval', 220], ['arc', 100]]);
export const digest = value => createHash('sha256').update(value).digest('hex');

export function officialNativeCases() {
  const fixtures = [];
  const source = {};
  for (const [pool, turns] of pools) {
    const root = new URL(pool + '/', official);
    const receipt = JSON.parse(readFileSync(new URL('receipt.json', root), 'utf8'));
    const directory = new URL('cases/', root);
    const files = readdirSync(directory).sort();
    assert.equal(files.length, turns);
    const hash = createHash('sha256');
    for (const filename of files) {
      const document = readFileSync(new URL(filename, directory), 'utf8');
      const { item } = readFixture(pool, filename, document);
      hash.update(filename).update('\0').update(document).update('\0');
      fixtures.push({ pool, filename, item });
    }
    const fixtureSha256 = hash.digest('hex');
    assert.equal(fixtureSha256, receipt.fixtureDigest, 'Official native inventory differs from its receipt');
    source[pool] = { turns, fixtureSha256, captureSha256: receipt.provenance.snapshot };
  }
  return { fixtures, source };
}

export function admittedA2(item) {
  const { syntax, position, speaker } = item.current;
  const addresses = new Set(syntax.map(({ id }) => id));
  let id = 'official.current';
  while (addresses.has(id)) id += '.next';
  const current = { id, type: 'dialogue.current', attrs: { speaker: [speaker], position: [String(position)] } };
  const input = [...syntax, current];
  const priorFrames = item.prior.map(frame => ({ ...frame, id: item.pool + '/' + item.id + '/m' + frame.position }));
  const a2 = interpretSemanticGoals(input, { priorFrames });
  measure(input, a2);
  verifyContext(a2, input, priorFrames);
  return { a2, priorFrames };
}
