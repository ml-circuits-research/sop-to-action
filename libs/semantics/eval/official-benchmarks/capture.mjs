import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createReader } from '../../../../../soplang-nlu/lib/reader.mjs';
import { validateSyntax } from '../../../../../soplang-nlu/lib/syntax.mjs';
import { pinModelDirectory } from '../../../../src/nlu/model-provenance.mjs';

const { values } = parseArgs({ options: { pool: { type: 'string' }, workers: { type: 'string', default: '3' } } });
const pool = values.pool;
const workers = Number(values.workers);
assert.ok(Number.isSafeInteger(workers) && workers >= 1 && workers <= 16);
const cache = new URL('../../../../.cache/official-a2/', import.meta.url);
const digest = x => createHash('sha256').update(x).digest('hex');
const sources = {
  'ifeval-transfer': '3c6f5d417622cf1cddb6ece90e38e69e1514a576574b1322f27c02748668650f',
  mtbench: '5259fe78ce976c845af9a6e57d65ac352bf88084631de52eacf5501c8568ab72',
  arc: '7179e745b6b46e9d7635f5915d52b266709d67bd9913d94158c4ac87a002f341',
  ifeval: '3a7f055feebdddb30178b2d83ee65fc7b6944f6c38f849a45614a2bdb9abea4d',
};
assert.ok(Object.hasOwn(sources, pool), 'Unknown prepared benchmark');
const source = readFileSync(new URL(pool + '.json', cache));
const cases = JSON.parse(source);
assert.equal(digest(source), sources[pool], 'Prepared benchmark differs from the pinned A2 input');
const nlu = new URL('../../../../../soplang-nlu/', import.meta.url);
const git = args => execFileSync('git', args, { cwd: fileURLToPath(nlu), encoding: 'utf8' }).trim();
const dependencies = ['lib', 'schemas', 'strategies/brainvss', 'strategies/hmm-rules/src',
  'strategies/rvss/hierarchy-checks/v2', 'tests/benchmark/syntax', 'models/stations/webmeet-2026-11-27'];
function checkTree() {
  assert.equal(git(['status', '--porcelain=v1', '--untracked-files=all', '--', ...dependencies]), '',
    'Native reader dependency paths have working-tree changes');
  return git(['rev-parse', 'HEAD']);
}
const revision = checkTree();
const dependencyTree = digest(git(['ls-tree', '-r', revision, '--', ...dependencies]));
const stationPath = realpathSync(new URL('models/stations/webmeet-2026-11-27/model.json', nlu));
const station = { name: 'webmeet-2026-11-27', sha256: digest(readFileSync(stationPath)) };
assert.equal(station.sha256, 'e15d5c48dfe10f59ad0f69dc505a3648550c2d40591f0c08edcb2133ca850cda');
process.env.SOP_STATIONS = stationPath;
const { brainvss } = await import('../../../../../soplang-nlu/strategies/brainvss/index.mjs');
const model = pinModelDirectory(fileURLToPath(new URL('.local-data/brainvss/model/v10-ka-c7-slim', nlu)));
assert.equal(model.identity.sha256, '27a98a7a50fabf8ca906852d9da18a6df68100f28945090ad0229c6a66b1dfd2');
const pythonCandidates = process.env.SOP_NLU_BRAINVSS_PYTHON ? [process.env.SOP_NLU_BRAINVSS_PYTHON]
  : ['python3', join(homedir(), 'nlp-venv/bin/python')];
const probe = 'import json,sys,numpy,torch; print(json.dumps(dict(python=sys.version.split()[0],numpy=numpy.__version__,torch=str(torch.__version__))))';
const python = pythonCandidates.find(candidate => spawnSync(candidate, ['-c', probe], { stdio: 'ignore' }).status === 0);
assert.ok(python, 'The BrainVSS Python runtime with NumPy and Torch is required');
const pythonRuntime = JSON.parse(execFileSync(python, ['-c', probe], { encoding: 'utf8' }));
process.env.OMP_NUM_THREADS = '1';
const decoding = { readings: 1, device: 'cpu', delta: 1, beam: 8 };
const binding = { format: 2, model: model.identity, revision, dependencyTree, station, ...decoding,
  runtime: { node: process.version, v8: process.versions.v8, platform: process.platform, arch: process.arch,
    ...pythonRuntime, ompThreads: 1 }, source: digest(source) };
const directory = new URL(pool + '-' + digest(JSON.stringify(binding)).slice(0, 16) + '/', cache);
mkdirSync(directory, { recursive: true, mode: 0o700 });
const work = cases.flatMap(({ id, turns }, index) => turns.map((prompt, turn) => ({ index, id, prompt, turn })));
const destination = item => new URL(item.index + '-' + item.turn + '.json', directory);
let cursor = 0;
let complete = 0;
async function capture() {
  const reader = await createReader({ strategy: brainvss, modelPath: model.path, python, ...decoding });
  try {
    while (cursor < work.length) {
      const item = work[cursor++];
      const file = destination(item);
      if (!existsSync(file)) {
        const result = await reader.propose(item.prompt);
        if (result.error && /unavailable|worker exited|timed out|broken pipe|out of memory|another request|ECONNRESET|EPIPE/i.test(result.error)) {
          throw new Error('BrainVSS infrastructure failure on ' + pool + '/' + item.index + '/' + item.turn);
        }
        assert.equal(result.engine, 'brainvss');
        assert.ok(Array.isArray(result.candidates) && result.candidates.length <= 1);
        const candidate = result.candidates[0];
        assert.ok(!candidate || candidate.check?.valid === true, 'Expected the native reader to validate its own candidate');
        const sop = candidate?.sop ?? null;
        const saved = { id: item.id, turn: item.turn, promptDigest: digest(item.prompt),
          status: sop ? 'native' : 'no_reading', sop };
        const temporary = fileURLToPath(file) + '.tmp-' + process.pid;
        writeFileSync(temporary, JSON.stringify(saved), { mode: 0o600 });
        renameSync(temporary, file);
      }
      if (++complete % 40 === 0) console.log(pool, complete, '/', work.length);
    }
  } finally { await reader.close(); }
}
await Promise.all(Array.from({ length: Math.min(workers, work.length) }, capture));
const rows = cases.map(({ id, category, turns }, index) => ({ id, category, frames: turns.map((prompt, turn) => {
  const saved = JSON.parse(readFileSync(destination({ index, turn })));
  assert.equal(saved.id, id);
  assert.equal(saved.turn, turn);
  assert.equal(saved.promptDigest, digest(prompt));
  assert.ok(saved.sop === null || typeof saved.sop === 'string');
  assert.equal(saved.status, saved.sop === null ? 'no_reading' : 'native');
  if (saved.sop !== null) assert.ok(validateSyntax(prompt, saved.sop).valid, 'Invalid cached native reading');
  return { promptDigest: saved.promptDigest, sop: saved.sop };
}) }));
const finalRevision = checkTree();
assert.equal(digest(git(['ls-tree', '-r', finalRevision, '--', ...dependencies])), dependencyTree,
  'Native reader dependency revision changed during capture');
assert.equal(digest(readFileSync(stationPath)), station.sha256, 'Station model changed during capture');
assert.deepEqual(pinModelDirectory(model.path).identity, model.identity, 'BrainVSS model changed during capture');
const snapshot = new URL(pool + '-native-v2.json', cache);
const tmp = fileURLToPath(snapshot) + '.tmp-' + process.pid;
writeFileSync(tmp, JSON.stringify({ pool, binding, rows }), { mode: 0o600 });
renameSync(tmp, snapshot);
console.log(JSON.stringify({ pool, conversations: rows.length, turns: work.length, native: rows.flatMap(row => row.frames).filter(frame => frame.sop).length }));
