import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runExternal } from '../eval/external/run.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../eval/external/syntax-snapshot.mjs';
import { createSynthesizer } from '../src/index.mjs';

async function snapshotPath(t) {
  const directory = await mkdtemp(join(tmpdir(), 'sop-syntax-snapshot-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return join(directory, 'syntax.json');
}

const syntax = '@c syntax.clause form=interrogative verb="is" subject=$q complement=$e\n'
  + '@q syntax.nominal head="What"\n@e syntax.nominal head="Alder"';

test('recorded syntax replays the same public evaluation without loading a reader', async t => {
  const path = await snapshotPath(t);
  const makeSynthesizer = options => createSynthesizer({ ...options, storage: 'memory' });
  let calls = 0;
  let closes = 0;
  const { syntaxMode: recordMode, ...recorded } = await runExternal({
    pool: 'fixed', percent: 10, sampleSeed: 'snapshot-test', nlu: 'hmm-rules', recordSyntax: path,
    createSynthesizer: makeSynthesizer,
    async createSyntaxReader({ strategy }) {
      assert.equal(strategy, 'hmm-rules');
      return {
        name: 'hmm-rules',
        async parse() {
          return calls++ % 2 ? { sop: null, status: 'unavailable', candidates: [] }
            : { sop: syntax, status: 'ok', candidates: [{ sop: syntax }, { sop: syntax }] };
        },
        async close() { closes++; },
      };
    },
  });
  assert.equal(recordMode, 'record');
  assert.equal(calls, recorded.summary.turns);
  assert.equal(closes, 1);
  assert.ok(recorded.summary.nluStatuses.ok);
  assert.ok(recorded.summary.nluStatuses.unavailable);
  assert.ok(recorded.summary.nluCandidates > 0);

  const { syntaxMode: replayMode, ...replayed } = await runExternal({
    replaySyntax: path,
    createSynthesizer: makeSynthesizer,
    createSyntaxReader: () => assert.fail('Replay must not initialize a live reader'),
  });
  assert.equal(replayMode, 'replay');
  assert.deepEqual(replayed, recorded);

  await assert.rejects(runExternal({ replaySyntax: path, nlu: 'brainvss' }), /nlu mismatch/u);
});

test('a snapshot is bound to the manifest, case order and exact input texts', async t => {
  const path = await snapshotPath(t);
  const selected = [{ id: 'a', turns: ['First', 'Second'] }, { id: 'b', turns: ['Third'] }];
  const binding = { pool: 'fixed', manifestDigest: 'fixture', percent: 100, sampleSeed: 'test', nlu: 'hmm-rules' };
  const recorder = recordingSyntaxReader({
    name: 'hmm-rules',
    async parse() { return { sop: syntax, status: 'ok', candidates: [{ sop: syntax }] }; },
  }, selected);
  for (const item of selected) {
    for (const text of item.turns) await recorder.parse(text);
  }
  recorder.save(path, binding);

  const snapshot = loadSyntaxSnapshot(path);
  assert.throws(() => replaySyntaxReader(snapshot, selected, { ...binding, manifestDigest: 'changed' }),
    /manifestDigest mismatch/u);
  assert.throws(() => replaySyntaxReader(snapshot, selected.toReversed(), binding), /sample mismatch/u);
  const reorderedTurns = [{ id: 'a', turns: ['Second', 'First'] }, selected[1]];
  assert.throws(() => replaySyntaxReader(snapshot, reorderedTurns, binding), /sample mismatch/u);
  const changedText = [{ id: 'a', turns: ['First ', 'Second'] }, selected[1]];
  assert.throws(() => replaySyntaxReader(snapshot, changedText, binding), /sample mismatch/u);
  const reader = replaySyntaxReader(snapshot, selected, binding);
  await assert.rejects(reader.parse('Second'), /turn mismatch/u);
  assert.throws(() => reader.finish(), /processed 0 of 3 turns/u);
});
