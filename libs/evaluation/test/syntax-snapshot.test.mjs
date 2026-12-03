import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runExternal } from '../../../eval/external/run.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../../eval/external/syntax-snapshot.mjs';
import { createSynthesizer } from '../../../src/index.mjs';

test('selective refresh reuses unchanged supplied directives and their checkpoint identities', async t => {
  const { refreshEnvelope } = await import('../../../eval/external/refresh-envelope.mjs');
  const { readPool, sampleCases } = await import('../../../eval/external/sample.mjs');
  const { sourceEnvelopeProjection } = await import('../../../src/nlu/source-envelope.mjs');
  const corpus = readPool('wildchat-1m');
  const binding = { pool: 'wildchat-1m', manifestDigest: corpus.manifestDigest,
    percent: 1, sampleSeed: 'general-transfer-01', nlu: 'brainvss' };
  const sample = sampleCases(corpus.cases, binding.percent, binding.sampleSeed);
  const readerModel = { name: 'recorded-checkpoint', sha256: 'a'.repeat(64) };
  let bounded = 0;
  const recorder = recordingSyntaxReader({
    name: 'brainvss',
    async parse(text) {
      const { admission } = sourceEnvelopeProjection(text);
      bounded += Number(Boolean(admission));
      return { sop: null, status: 'no-match', candidateCount: 0, readerModel,
        ...(admission && { admission }) };
    },
  }, sample);
  for (const item of sample) {
    for (const text of item.turns) await recorder.parse(text);
  }
  assert.ok(bounded > 0, 'The replay must include actual delimited source inputs');
  const path = await snapshotPath(t);
  recorder.save(path, binding);
  const before = loadSyntaxSnapshot(path);
  const result = await refreshEnvelope(path, path + '.new', async () => {
    throw new Error('An unchanged boundary must not start a reader');
  });
  assert.equal(result.refreshed, 0);
  assert.equal(result.reused, before.parses.length);
  assert.deepEqual(loadSyntaxSnapshot(path + '.new').parses, before.parses);
  assert.equal(loadSyntaxSnapshot(path + '.new').parseDigest, before.parseDigest);
});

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
    reportPath: path + '.report',
    createSynthesizer: makeSynthesizer,
    createSyntaxReader: () => assert.fail('Replay must not initialize a live reader'),
  });
  assert.equal(replayMode, 'replay');
  assert.deepEqual(replayed, recorded);
  const saved = JSON.parse(await readFile(path + '.report', 'utf8'));
  const stages = saved.results.flatMap(({ transcript }) => transcript.flatMap(turn => turn.stages));
  assert.ok(stages.length && stages.every(stage => Array.isArray(stage.outputTypes)));
  assert.ok(stages.some(stage => stage.outputTypes.length === 0));
  assert.ok(stages.some(stage => stage.outputTypes.includes('chat.reply')));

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

test('source envelopes replay at exact UTF-16 boundaries and a legacy parse never gains a passage', async t => {
  const { sourceEnvelope } = await import('../../../src/nlu/source-envelope.mjs');
  const text = 'Summarize the following passage:\r\n  One claim. A second claim. 🐇';
  const selected = [{ id: 'passage', turns: [text] }];
  const path = await snapshotPath(t);
  const binding = { pool: 'fixed', manifestDigest: 'test', percent: 100, sampleSeed: 'envelope-test', nlu: 'brainvss' };
  const sop = '@command syntax.clause form=imperative verb="Summarize" complement=$target\n@target syntax.nominal head="passage" dependent="the" dependent="following"';
  const parsed = { sop, status: 'ok', candidates: [{ sop }], admission: sourceEnvelope(text) };
  const recorder = recordingSyntaxReader({ name: 'brainvss', parse: async () => parsed }, selected);
  await recorder.parse(text);
  recorder.save(path, binding);
  const snapshot = loadSyntaxSnapshot(path);
  assert.equal(snapshot.version, 2);
  const synth = await createSynthesizer({ storage: 'memory', nluReader: replaySyntaxReader(snapshot, selected, binding) });
  t.after(() => synth.close());
  const replayed = await synth.createSession().turn(text);
  assert.equal(replayed.circuit.get('turn.passage').attrs.text[0], JSON.stringify('  One claim. A second claim. 🐇'));
  const legacy = await synth.createSession().turn(text, { syntaxSopOverride: sop });
  assert.equal(legacy.circuit.byType('turn.passage').length, 0);
  assert.equal(legacy.circuit.byType('plan.extract_goal').length, 0);
  const invalid = { ...parsed, admission: { ...parsed.admission, passageStart: parsed.admission.passageStart + 1 } };
  const tampered = await createSynthesizer({ storage: 'memory', nluReader: { name: 'test', parse: async () => invalid } });
  t.after(() => tampered.close());
  await assert.rejects(tampered.createSession().turn(text), /source envelope does not match/u);
});

test('selective refresh preserves candidate counts and refreshes a previously admitted turn', async t => {
  const { refreshEnvelope } = await import('../../../eval/external/refresh-envelope.mjs');
  const { readFixedPool } = await import('../../../eval/fixed.mjs');
  const { sampleCases } = await import('../../../eval/external/sample.mjs');
  const { sourceEnvelopeProjection } = await import('../../../src/nlu/source-envelope.mjs');
  const corpus = readFixedPool();
  const binding = { pool: 'fixed', manifestDigest: corpus.manifestDigest,
    percent: 10, sampleSeed: 'snapshot-test', nlu: 'hmm-rules' };
  const sample = sampleCases(corpus.cases, binding.percent, binding.sampleSeed);
  const turns = sample.flatMap(({ turns }) => turns);
  assert.ok(turns.length > 1 && turns.every(text => sourceEnvelopeProjection(text).status === 'ordinary'));
  const path = await snapshotPath(t);
  let index = 0;
  const recorder = recordingSyntaxReader({
    name: 'hmm-rules',
    async parse() {
      const entry = { sop: syntax, status: 'ok', candidateCount: 3 };
      if (index++ === 0) entry.admission = {
        type: 'source_envelope', boundary: 'former.policy', directiveEnd: 1, passageStart: 2, passageEnd: turns[0].length,
      };
      return entry;
    },
  }, sample);
  for (const text of turns) await recorder.parse(text);
  recorder.save(path, binding);
  const calls = [];
  const refreshed = await refreshEnvelope(path, path + '.new', async () => ({
    name: 'hmm-rules', async parse(text) { calls.push(text); return { sop: null, status: 'no-match', candidateCount: 0 }; },
    async close() {},
  }));
  const snapshot = loadSyntaxSnapshot(path + '.new');
  assert.deepEqual(calls, [turns[0]]);
  assert.deepEqual(snapshot.refresh, refreshed);
  assert.equal(refreshed.refreshed, 1);
  assert.equal(refreshed.reused, turns.length - 1);
  assert.equal(snapshot.version, 1);
  assert.deepEqual(snapshot.parses[0], { sop: null, status: 'no-match', candidates: 0 });
  assert.deepEqual(snapshot.parses.slice(1), loadSyntaxSnapshot(path).parses.slice(1));
  await assert.rejects(refreshEnvelope(path, path), /separate output path/u);
});
