import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  createFluencyScorer,
  loadFluencyPolicy,
  splitSentenceTokens,
  tokenize,
  DEFAULT_POLICY_PATH,
} from '../eval/metrics/fluency.mjs';

// The tiny fixture LM (test/fixtures/fluency-lm-tiny.sqlite) is trained by
// test/fixtures/build-fluency-tiny.sh on a deterministic in-domain corpus. It is scored with the
// REAL policy file: the policy anchors its perplexity thresholds to each LM's own corpus
// self-perplexity, so the same numbers calibrate a 70k-sentence index and a 1600-row fixture.
const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const COMMITTED_FIXTURE = p('test/fixtures/fluency-lm-tiny.sqlite');
const TINY_CORPUS = p('test/fixtures/fluency-tiny-corpus.jsonl');
const hasPython = spawnSync('python3', ['--version'], { encoding: 'utf8' }).status === 0;

// `*.sqlite` is gitignored, so the committed fixture may be absent in a fresh clone: build the
// same deterministic LM into a temp dir instead of writing into the tree, and only skip when
// python3 is unavailable too.
let fixtureLm = existsSync(COMMITTED_FIXTURE) ? COMMITTED_FIXTURE : null;
let fixtureTmpDir = null;
function fixtureLmPath() {
  if (fixtureLm) return fixtureLm;
  if (!hasPython) return null;
  fixtureTmpDir = mkdtempSync(join(tmpdir(), 'fluency-fixture-'));
  fixtureLm = join(fixtureTmpDir, 'fluency-lm-tiny.sqlite');
  execFileSync('python3', [
    p('tools/build-ngram-lm.py'),
    '--dolly', TINY_CORPUS,
    '--knowledge', '',
    '--skw', '',
    '--out', fixtureLm,
    '--order', '3',
    '--vocab', '2000',
    '--heldout-pct', '0',
    '--seed', 'sop-stars-v1',
  ], { encoding: 'utf8' });
  return fixtureLm;
}

const NO_FIXTURE = existsSync(COMMITTED_FIXTURE) ? false : (hasPython ? false : 'python3 and the tiny LM fixture are both unavailable');

const GARBLED = 'The moon of cheese is a moon which moons the moon of moon.';
const WEREWOLF = 'What happens if a person sees the full moon, they may turn into a werewolf. '
  + 'A common misconception is that a werewolf comes out during a full moon.';
const VERBOSE = [
  'A moon is a natural satellite that orbits a planet.',
  'Mars has two small moons named Phobos and Deimos.',
  'Penguins are birds that cannot fly but can swim.',
  'The cat sat on the mat and looked at the moon.',
  'Saturn is known for its bright rings of ice and dust.',
  'The sun is the star at the centre of our solar system.',
  'Water boils at one hundred degrees celsius at sea level.',
].join(' ');

const newScorer = () => createFluencyScorer({ lmPath: fixtureLmPath() });

test('fluency policy: SchemaValidator-strict data file, all mapping constants present', () => {
  const policy = loadFluencyPolicy(DEFAULT_POLICY_PATH);
  assert.equal(policy.order, 3);
  assert.ok(policy.vocabSize >= 1000);
  for (const key of ['ppl_ok_ratio', 'ppl_scale', 'ppl_high_ratio', 'short_cutoff',
    'short_floor', 'short_ppl_max_ratio', 'len_z_max', 'len_penalty', 'rare_fold_count']) {
    assert.equal(typeof policy.param[key], 'number', `policy param ${key} must be numeric`);
  }
  const byName = policy.penaltyByName;
  assert.ok(byName.get('repeated_clause'), 'repeated_clause penalty wire');
  assert.ok(byName.get('double_space'), 'double_space penalty wire');
  assert.ok(byName.get('odd_punctuation'), 'odd_punctuation penalty wire');
  assert.ok(byName.get('repeated_clause').window >= 2);
});

test('(a) an honest one-word answer is not punished: "No." >= 8.0', { skip: NO_FIXTURE }, () => {
  const r = newScorer().scoreReply('No.');
  assert.ok(r.flu >= 8.0, `expected >= 8.0, got ${r.flu}`);
  assert.ok(r.flags.includes('SHORT-OK'));
  assert.deepEqual(r.flags.filter((f) => f === 'HIGH-PPL'), []);
});

test('(b) a terse factual answer stays high: "2 — Mars has 2 moons." >= 8.0', { skip: NO_FIXTURE }, () => {
  const r = newScorer().scoreReply('2 — Mars has 2 moons.');
  assert.ok(r.flu >= 8.0, `expected >= 8.0, got ${r.flu}`);
  assert.deepEqual(r.flags.filter((f) => f === 'OVER-LEN'), []);
});

test('(c) a garbled reply scores LOW and is flagged HIGH-PPL', { skip: NO_FIXTURE }, () => {
  const r = newScorer().scoreReply(GARBLED);
  assert.ok(r.flu < 5.0, `expected < 5.0, got ${r.flu}`);
  assert.ok(r.flags.includes('HIGH-PPL'), `flags: ${r.flags}`);
});

test('(d) the werewolf misconception reply is not punished by fluency (coherence decides)', { skip: NO_FIXTURE }, () => {
  const r = newScorer().scoreReply(WEREWOLF);
  assert.ok(r.flu > 6.0, `expected > 6.0, got ${r.flu}`);
  assert.ok(!r.flags.includes('OVER-LEN'), `flags: ${r.flags}`);
});

test('(e) a verbose over-length reply is flagged OVER-LEN through lenZ', { skip: NO_FIXTURE }, () => {
  const scorer = newScorer();
  const policy = loadFluencyPolicy(DEFAULT_POLICY_PATH);
  const r = scorer.scoreReply(VERBOSE);
  assert.ok(r.flags.includes('OVER-LEN'), `flags: ${r.flags}`);
  assert.ok(r.lenZ > policy.param.len_z_max, `lenZ ${r.lenZ} vs max ${policy.param.len_z_max}`);
});

test('(f) determinism: identical input => identical score', { skip: NO_FIXTURE }, () => {
  const scorer = newScorer();
  for (const text of [GARBLED, WEREWOLF, 'No.', VERBOSE]) {
    assert.deepEqual(scorer.scoreReply(text), scorer.scoreReply(text));
  }
});

test('(g) absent LM (or absent policy) degrades to nulls instead of guessing', () => {
  const missing = createFluencyScorer({ lmPath: p('build/definitely-not-built.sqlite') });
  assert.equal(missing.available, false);
  const r = missing.scoreReply('No.');
  assert.equal(r.flu, null);
  assert.equal(r.ppl, null);
  assert.equal(r.lenZ, null);
  assert.deepEqual(r.flags, []);
  const noPolicy = createFluencyScorer({ lmPath: fixtureLmPath(), policy: null, policyPath: p('nope.sop') });
  assert.equal(noPolicy.available, false);
  assert.equal(noPolicy.scoreReply('No.').flu, null);
});

test('thresholds are data: overriding policy params moves the score, no JS constants involved', { skip: NO_FIXTURE }, () => {
  const scorer = newScorer();
  const base = loadFluencyPolicy(DEFAULT_POLICY_PATH);
  const text = 'Mars has two small moons named Phobos and Deimos.';
  const normal = scorer.scoreReply(text, base);
  const strict = scorer.scoreReply(text, {
    ...base,
    param: { ...base.param, ppl_ok_ratio: base.param.ppl_ok_ratio / 8 },
  });
  assert.ok(strict.flu < normal.flu, `${strict.flu} should be below ${normal.flu}`);
});

test('repeated declarative clause is penalised and flagged REPEAT', { skip: NO_FIXTURE }, () => {
  const scorer = newScorer();
  const once = scorer.scoreReply('The cat sat on the mat and looked at the moon.');
  const twice = scorer.scoreReply(
    'The cat sat on the mat and looked at the moon. The cat sat on the mat and looked at the moon.',
  );
  assert.ok(twice.flags.includes('REPEAT'), `flags: ${twice.flags}`);
  assert.ok(twice.flu < once.flu, `${twice.flu} should be below ${once.flu}`);
});

test('surface hygiene cues come from the policy penalty wires', { skip: NO_FIXTURE }, () => {
  const scorer = newScorer();
  const clean = scorer.scoreReply('The cat sat on the mat and looked at the moon.');
  const noisy = scorer.scoreReply('The cat sat on the mat  and looked at the moon!!');
  assert.ok(noisy.flags.includes('HYGIENE'), `flags: ${noisy.flags}`);
  assert.ok(noisy.flu < clean.flu);
});

test('scorer reports its LM identity and per-sentence aggregation inputs', { skip: NO_FIXTURE }, () => {
  const scorer = newScorer();
  assert.equal(scorer.available, true);
  assert.equal(scorer.model.meta.tokenizer, 'tok-v1');
  const r = scorer.scoreReply('Mars has two small moons named Phobos and Deimos. It orbits the sun.');
  assert.equal(r.sentences, 2);
  assert.ok(r.tokens > 5);
  assert.ok(r.ppl > 0);
  assert.equal(r.shortPath, false);
});

test.after(() => {
  if (fixtureTmpDir) rmSync(fixtureTmpDir, { recursive: true, force: true });
});

test('tokenizer: digits collapse, punctuation separates, no regexes in the hot path', () => {
  assert.deepEqual(tokenize('2 — Mars has 2 moons.'), ['<num>', 'mars', 'has', '<num>', 'moons']);
  assert.deepEqual(tokenize("Don't Panic!"), ['don', 't', 'panic']);
  assert.deepEqual(splitSentenceTokens('One. Two! Three?'), [['one'], ['two'], ['three']]);
});

test('trainer determinism: two runs of the tiny corpus give identical tables (built_at aside)', { skip: !hasPython && 'python3 not available' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'fluency-lm-'));
  const build = (out) => execFileSync('python3', [
    p('tools/build-ngram-lm.py'),
    '--dolly', TINY_CORPUS,
    '--knowledge', '',
    '--skw', '',
    '--out', out,
    '--order', '3',
    '--vocab', '2000',
    '--heldout-pct', '0',
    '--seed', 'sop-stars-v1',
  ], { encoding: 'utf8' });
  try {
    const a = join(dir, 'a.sqlite');
    const b = join(dir, 'b.sqlite');
    build(a);
    build(b);
    assert.ok(existsSync(a) && existsSync(b));
    const dump = (file) => {
      const db = new DatabaseSync(file, { readOnly: true });
      const out = {};
      for (const table of ['lm_unigram', 'lm_bigram', 'lm_trigram', 'lm_short_unigram',
        'lm_short_bigram', 'lm_len_stats']) {
        out[table] = db.prepare(`SELECT * FROM ${table} ORDER BY 1, 2, 3`).all()
          .map((row) => JSON.stringify(row));
      }
      out.lm_meta = db.prepare("SELECT key, value FROM lm_meta WHERE key <> 'built_at' ORDER BY key")
        .all().map((row) => `${row.key}=${row.value}`);
      db.close();
      return out;
    };
    assert.deepEqual(dump(a), dump(b));
    const db = new DatabaseSync(a, { readOnly: true });
    const meta = {};
    for (const row of db.prepare('SELECT key, value FROM lm_meta').all()) meta[row.key] = row.value;
    db.close();
    assert.equal(meta.order, '3');
    assert.equal(meta.tokenizer, 'tok-v1');
    assert.ok(Number(meta.disc_tg_1) > 0 && Number(meta.disc_bg_1) > 0);
    assert.ok(Number(meta.train_ppl) > 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('tokenizer parity with the trainer (JS vs python3)', { skip: !hasPython && 'python3 not available' }, () => {
  const samples = [
    '2 — Mars has 2 moons.',
    "Don't Panic! 1889 was a year.",
    'The Mona Lisa — a portrait (by Leonardo da Vinci).',
    'Café naïve 3.5 km',
  ];
  const script = `import json, importlib.util, sys
spec = importlib.util.spec_from_file_location('lm', sys.argv[1])
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
print(json.dumps([mod.tokenize(s) for s in json.loads(sys.argv[2])]))`;
  const out = execFileSync('python3', ['-c', script, p('tools/build-ngram-lm.py'), JSON.stringify(samples)], {
    encoding: 'utf8',
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
  });
  assert.deepEqual(samples.map((s) => tokenize(s)), JSON.parse(out));
});
