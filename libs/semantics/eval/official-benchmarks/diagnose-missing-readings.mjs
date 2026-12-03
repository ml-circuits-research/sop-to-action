import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Session } from 'node:inspector';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { pinModelDirectory } from '../../../../src/nlu/model-provenance.mjs';

const { values: { pool, id, turn, list, 'trace-repeated-keys': traceRepeatedKeys } } = parseArgs({ options: {
  pool: { type: 'string' }, id: { type: 'string' }, turn: { type: 'string' }, list: { type: 'boolean' }, 'trace-repeated-keys': { type: 'boolean' },
} });
const counts = { mtbench: 9, arc: 6, ifeval: 7, 'ifeval-transfer': 14 };
assert.ok(Object.hasOwn(counts, pool), 'Select --pool mtbench, arc, ifeval or ifeval-transfer');
assert.ok(!(list && traceRepeatedKeys), 'Choose listing or a traced replay');
assert.ok((id === undefined) === (turn === undefined), 'Specify both --id and --turn to replay one case');
const digest = value => createHash('sha256').update(value).digest('hex');
const cache = new URL('../../../../.cache/official-a2/', import.meta.url);
const transfer = pool === 'ifeval-transfer';
const receipt = JSON.parse(readFileSync(new URL(transfer
  ? 'ifeval/transfer/manifest.json' : pool + '/receipt.json', import.meta.url)));
const { snapshot, binding } = transfer
  ? { snapshot: receipt.snapshotSha256, binding: Object.fromEntries(
    Object.entries(receipt).filter(([key]) => !['snapshotSha256', 'compressedSha256'].includes(key))) }
  : receipt.provenance;
const archiveBytes = readFileSync(transfer
  ? new URL('ifeval/transfer/native.json.gz', import.meta.url)
  : new URL(pool + '-native-v2.json', cache));
if (transfer) assert.equal(digest(archiveBytes), receipt.compressedSha256, 'Transfer archive digest differs from the manifest');
const archived = transfer ? gunzipSync(archiveBytes) : archiveBytes;
assert.equal(digest(archived), snapshot, 'Native capture differs from the pinned snapshot');
const captured = JSON.parse(archived);
assert.equal(captured.pool, pool);
assert.deepEqual(captured.binding, binding);
const missing = captured.rows.flatMap(({ id, category, frames }, index) => frames
  .flatMap(({ promptDigest, sop }, position) => sop === null ? [{
    id, category, turn: position + 1, case: index + 1, promptDigest,
    firstTurnNative: position > 0 ? frames[0].sop !== null : null,
  }] : []));
assert.equal(missing.length, counts[pool]);
const cases = id === undefined ? missing : missing.filter(row => row.id === id && row.turn === Number(turn));
assert.ok(cases.length, 'Selection excludes every frozen missing reading');

if (list) {
  console.log(JSON.stringify({ pool, binding, cases }, null, 2));
} else {
  const prepared = readFileSync(new URL(pool + '.json', cache));
  assert.equal(digest(prepared), binding.source, 'Prepared prompt set differs from the pinned source');
  const inputs = JSON.parse(prepared);
  const readerRepo = new URL('../../../../../soplang-nlu/', import.meta.url);
  const git = (args, opts = {}) => execFileSync('git', args, { cwd: fileURLToPath(readerRepo), ...opts });
  const paths = ['lib', 'schemas', 'strategies/brainvss', 'strategies/hmm-rules/src',
    'strategies/rvss/hierarchy-checks/v2', 'tests/benchmark/syntax', 'models/stations/' + binding.station.name];
  const tree = git(['ls-tree', '-r', binding.revision, '--', ...paths], { encoding: 'utf8' }).trim();
  assert.equal(digest(tree), binding.dependencyTree, 'Reader dependency tree differs from the capture');
  const model = pinModelDirectory(fileURLToPath(new URL('.local-data/brainvss/model/' + binding.model.name, readerRepo)));
  assert.deepEqual(model.identity, binding.model, 'BrainVSS weights differ from the capture');

  const probe = 'import json,sys,numpy,torch; print(json.dumps(dict(python=sys.version.split()[0],numpy=numpy.__version__,torch=str(torch.__version__))))';
  const python = (process.env.SOP_NLU_BRAINVSS_PYTHON ? [process.env.SOP_NLU_BRAINVSS_PYTHON]
    : ['python3', join(homedir(), 'nlp-venv/bin/python')])
    .find(candidate => spawnSync(candidate, ['-c', probe], { stdio: 'ignore' }).status === 0);
  assert.ok(python, 'The pinned BrainVSS Python runtime is required');
  const runtime = { node: process.version, v8: process.versions.v8, platform: process.platform, arch: process.arch,
    ...JSON.parse(execFileSync(python, ['-c', probe], { encoding: 'utf8' })), ompThreads: 1 };
  assert.deepEqual(runtime, binding.runtime, 'Runtime differs from the capture');

  const checkout = mkdtempSync(fileURLToPath(new URL('a1-replay-', cache)));
  let trace;
  try {
    // Read the pinned Git object. The current NLU working tree is never consulted or changed.
    const archive = git(['archive', binding.revision, '--', ...paths], { maxBuffer: 64 * 1024 * 1024 });
    execFileSync('tar', ['-xf', '-', '-C', checkout], { input: archive });
    const station = join(checkout, 'models/stations', binding.station.name, 'model.json');
    assert.equal(digest(readFileSync(station)), binding.station.sha256, 'Station model differs from the capture');
    process.env.SOP_STATIONS = station;
    process.env.OMP_NUM_THREADS = '1';
    if (traceRepeatedKeys) trace = await observeRepeatedKeys(join(checkout, 'lib/syntax.mjs'));
    const { createReader } = await import(pathToFileURL(join(checkout, 'lib/reader.mjs')));
    const { brainvss } = await import(pathToFileURL(join(checkout, 'strategies/brainvss/index.mjs')));
    const { readings, device, delta, beam } = binding;
    const reader = await createReader({ strategy: brainvss, modelPath: model.path, python, readings, device, delta, beam });
    const results = [];
    try {
      for (const row of cases) {
        const input = inputs[row.case - 1];
        assert.equal(input.id, row.id);
        const prompt = input.turns[row.turn - 1];
        assert.equal(digest(prompt), row.promptDigest, 'Selected user turn differs from the capture');
        const proposed = await reader.propose(prompt);
        assert.equal(proposed.engine, 'brainvss');
        const error = proposed.error ?? '';
        const result = diagnose(error, proposed.candidates.length);
        const repeatedKeys = trace?.take();
        if (result.finding === 'repeated-key' && trace) {
          assert.ok(repeatedKeys.length, 'Pinned validation returned repeated-key without an observed finding');
        }
        results.push({ ...row, ...result, ...(trace && { repeatedKeys }), candidates: proposed.candidates.length, rejected: proposed.rejected.length,
          errorDigest: error ? digest(error) : null });
      }
    } finally {
      await reader.close();
    }
    console.log(JSON.stringify({ pool, binding, cases: results }, null, 2));
    if (results.some(row => row.candidates > 0 || row.code === 'infrastructure_error')) process.exitCode = 1;
  } finally {
    trace?.close();
    rmSync(checkout, { recursive: true, force: true });
  }
}

function diagnose(error, candidates) {
  if (/unavailable|worker exited|timed out|broken pipe|out of memory|another request|ECONNRESET|EPIPE/i.test(error)) {
    return { code: 'infrastructure_error' };
  }
  if (error === 'RuntimeError: no finished reading') return { code: 'no_finished_reading' };
  const finding = /^invalid circuit: ([a-z]+(?:-[a-z]+)*)$/u.exec(error)?.[1];
  if (finding) return { code: 'invalid_circuit', finding };
  if (error.startsWith('replay:')) return { code: 'replay_error' };
  if (error === 'no valid circuit') return { code: 'no_valid_circuit' };
  if (error === 'The strategy returned no circuit.') return { code: 'no_circuit' };
  return { code: candidates ? 'native_candidate' : 'other_reader_error' };
}

async function observeRepeatedKeys(syntax) {
  // This anchor belongs to validateSyntax in both archived dependency trees.
  const lines = readFileSync(syntax, 'utf8').split('\n');
  const lineNumber = lines.indexOf('  return {valid: findings.length === 0, findings, placements, words: words.length}');
  assert.ok(lineNumber >= 0, 'Pinned validateSyntax return location is missing');
  const session = new Session();
  session.connect();
  let hits = [];
  let failure;
  session.on('Debugger.paused', ({ params: { callFrames } }) => {
    const [frame, caller] = callFrames;
    if (frame.functionName !== 'validateSyntax' || caller?.functionName !== 'circuitOf') {
      session.post('Debugger.resume');
      return;
    }
    session.post('Debugger.evaluateOnCallFrame', {
      callFrameId: frame.callFrameId,
      expression: `findings.filter(finding => finding.code === 'repeated-key').map(({code, wire, key}) => {
        const candidate = byId.get(wire);
        const count = candidate.slots.filter(([slot]) => slot === key).length;
        return {code, wire, type: candidate.type, key, count};
      })`,
      returnByValue: true,
    }, (error, result) => {
      try {
        assert.ifError(error);
        assert.ok(!result.exceptionDetails && Array.isArray(result.result.value), 'Could not inspect pinned validator findings');
        hits.push(...result.result.value);
      } catch (error) {
        failure = error;
      } finally {
        session.post('Debugger.resume');
      }
    });
  });
  const post = (method, params) => new Promise((resolve, reject) => {
    session.post(method, params, (error, result) => error ? reject(error) : resolve(result));
  });
  try {
    await post('Debugger.enable');
    await post('Debugger.setBreakpointByUrl', { url: pathToFileURL(syntax).href, lineNumber });
  } catch (error) {
    session.disconnect();
    throw error;
  }
  return {
    take() {
      if (failure) throw failure;
      const observations = [...new Map(hits.map(hit => [JSON.stringify(hit), hit])).values()];
      hits = [];
      return observations;
    },
    close: () => session.disconnect(),
  };
}
