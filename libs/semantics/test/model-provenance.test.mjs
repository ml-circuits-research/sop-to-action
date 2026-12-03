import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pinModelDirectory } from '../../../src/nlu/model-provenance.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../../eval/external/syntax-snapshot.mjs';

test('a pinned model and mixed snapshot retain their actual checkpoint identities', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'sop-model-provenance-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const name of ['old', 'new']) {
    await mkdir(join(directory, name));
    await writeFile(join(directory, name, 'model.pt'), name);
  }
  const current = join(directory, 'current');
  await symlink('old', current);
  const first = pinModelDirectory(current);
  await unlink(current);
  await symlink('new', current);
  const second = pinModelDirectory(current);
  assert.equal(await readFile(join(first.path, 'model.pt'), 'utf8'), 'old');
  assert.equal(first.identity.sha256, createHash('sha256').update('old').digest('hex'));
  assert.notDeepEqual(first.identity, second.identity);

  const selected = [{ id: 'one', turns: ['First', 'Second', 'Legacy'] }];
  const binding = { pool: 'model-test', manifestDigest: 'frozen', percent: 100,
    sampleSeed: 'model-test', nlu: 'brainvss' };
  const identities = [first.identity, second.identity, undefined];
  let index = 0;
  const recorder = recordingSyntaxReader({
    name: 'brainvss',
    async parse() {
      const readerModel = identities[index++];
      return { sop: null, status: 'no-match', candidateCount: 0,
        ...(readerModel && { readerModel }) };
    },
  }, selected);
  for (const text of selected[0].turns) await recorder.parse(text);
  const path = join(directory, 'syntax.json');
  recorder.save(path, binding);
  const snapshot = loadSyntaxSnapshot(path);
  const replay = replaySyntaxReader(snapshot, selected, binding);
  for (const [offset, text] of selected[0].turns.entries()) {
    assert.deepEqual((await replay.parse(text)).readerModel, identities[offset]);
  }
  replay.finish();
  snapshot.parses[0].readerModel.sha256 = 'changed';
  await writeFile(path, JSON.stringify(snapshot));
  assert.throws(() => loadSyntaxSnapshot(path), /checksum/u);
});
