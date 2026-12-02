import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildResponseMd,
  checkFinalAnswer,
  formatFinalAnswerLine,
  memoizeEvalReader,
  normalizeAnswer,
  parseChatMd,
  parseCliArgs,
  parseExpectedMd,
  replyFindings,
  scoreReplyChecks,
  strategyHeading,
} from '../eval/run-eval.mjs';
import { Circuit } from '../src/core/circuit.mjs';
import { mergeJudgeScores } from '../eval/apply-judge-scores.mjs';
import { parseRescoreArgs, rescoreRun } from '../eval/rescore-eval.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

const CHAT_FIXTURE = `# Smoke case
Case: smoke
Focus: greeting, name memory, penguin knowledge

## Turns
1: Hi, I am Andrei and I love astronomy.
2: I also like penguins.
3: Can penguins fly?
- this line is not a turn
not a turn either
4: How many moons does Mars have?
`;

const EXPECTED_FIXTURE = `# Expected — smoke
## Auto checks
- turn 4 expects: mars has 2 moons accept: 2|two
- turn 3 expects: no
- prose inside the section is ignored
## Judge hints
- The assistant should greet Andrei warmly.
-   Turn 4 must lead with the number (2) grounded in k.space.
`;

test('parseChatMd reads header fields and numbered turns, ignoring other lines', () => {
  const chat = parseChatMd(CHAT_FIXTURE);
  assert.equal(chat.title, 'Smoke case');
  assert.equal(chat.caseId, 'smoke');
  assert.equal(chat.focus, 'greeting, name memory, penguin knowledge');
  assert.deepEqual(chat.turns, [
    { n: 1, text: 'Hi, I am Andrei and I love astronomy.' },
    { n: 2, text: 'I also like penguins.' },
    { n: 3, text: 'Can penguins fly?' },
    { n: 4, text: 'How many moons does Mars have?' },
  ]);

  // The seed case in the repo must parse into four turns.
  const seed = parseChatMd(readFileSync(p('eval/cases/smoke/chat.md'), 'utf8'));
  assert.equal(seed.caseId, 'smoke');
  assert.equal(seed.turns.length, 4);
  assert.equal(parseChatMd(CHAT_FIXTURE.replace('Case: smoke', 'Case: smoke\nInput: cli')).input, 'cli');
  assert.throws(() => parseChatMd(CHAT_FIXTURE.replace('Case: smoke', 'Case: smoke\nInput: unknown')), /Unknown eval input profile/);
});

test('parseExpectedMd reads auto checks (with accept alternatives) and judge hints verbatim', () => {
  const exp = parseExpectedMd(EXPECTED_FIXTURE);
  assert.equal(exp.title, 'Expected — smoke');
  assert.deepEqual(exp.checks, [
    { turn: 4, expected: 'mars has 2 moons', accept: ['2', 'two'] },
    { turn: 3, expected: 'no', accept: [] },
  ]);
  assert.deepEqual(exp.judgeHints, [
    '- The assistant should greet Andrei warmly.',
    '-   Turn 4 must lead with the number (2) grounded in k.space.',
  ]);
});

test('normalizeAnswer lowercases, strips quotes and trailing punctuation, collapses spaces', () => {
  assert.equal(normalizeAnswer('  "Mars  has  2 moons."  '), 'mars has 2 moons');
  assert.equal(normalizeAnswer('No!!'), 'no');
  assert.equal(normalizeAnswer('  yes. '), 'yes');
  assert.equal(normalizeAnswer('\u201CNope\u201D'), 'nope');
  assert.equal(normalizeAnswer(null), '');
});

test('checkFinalAnswer PASSES a short reply whose first sentence carries the answer token', () => {
  assert.equal(checkFinalAnswer('no', { expected: 'no' }).ok, true);
  assert.equal(checkFinalAnswer('No', { expected: 'no' }).ok, true);
  assert.equal(checkFinalAnswer('No.', { expected: 'no' }).ok, true);
  assert.equal(checkFinalAnswer('"no"', { expected: 'no' }).ok, true);
  assert.equal(checkFinalAnswer("No \u2014 penguins can't fly.", { expected: 'no', accept: ['nope'] }).ok, true);
  assert.equal(checkFinalAnswer('2.', { expected: '2', accept: ['two'] }).ok, true);
  assert.equal(checkFinalAnswer('Two.', { expected: '2', accept: ['two'] }).ok, true);
  assert.equal(checkFinalAnswer('45', { expected: '45' }).ok, true);
  assert.equal(checkFinalAnswer("It's Romania.", { expected: 'romania', accept: ['rom\u00E2nia'] }).ok, true);
  assert.deepEqual(checkFinalAnswer('2.', { expected: '2', accept: ['two'] }), { ok: true, matched: '2' });

  // Format tolerance: the answer need not be the first word, only a standalone
  // token of the first sentence, and the reply may have a second sentence.
  assert.equal(checkFinalAnswer('Noted, 45 it is, nice.', { expected: '45' }).ok, true);
  assert.equal(checkFinalAnswer('Well, the answer is no for penguins.', { expected: 'no' }).ok, true);
  assert.equal(checkFinalAnswer('Mars has 2 moons. Fun detail: it is a rocky planet.', { expected: 'mars has 2 moons', accept: ['2', 'two'] }).ok, true);
});

test('checkFinalAnswer compares numbers numerically but never matches number words', () => {
  assert.equal(checkFinalAnswer('45', { expected: '45' }).ok, true);
  assert.equal(checkFinalAnswer('45.', { expected: '45' }).ok, true);
  assert.equal(checkFinalAnswer(' 45 ', { expected: '45' }).ok, true);
  assert.equal(checkFinalAnswer('46', { expected: '45' }).ok, false);
  assert.equal(checkFinalAnswer('forty-five', { expected: '45' }).ok, false);
  assert.equal(checkFinalAnswer('45', { expected: 'forty-five' }).ok, false);
});

test('token checks preserve signed, fractional, and Unicode numeric boundaries', () => {
  for (const mode of [undefined, 'contains', 'excludes']) {
    const check = { mode, expected: '2' };
    for (const reply of ['−2.', '-2.', '2.5.', '２．５。', '٢٫٥', '2,500', '٢٬٥٠٠', '2.5kg', '.2', '2024', '2e0']) {
      assert.equal(checkFinalAnswer(reply, check).ok, mode === 'excludes', reply);
    }
    for (const reply of ['“2.”', '＋２。', '٢', '02.00', '2, of course.']) {
      assert.equal(checkFinalAnswer(reply, check).ok, mode !== 'excludes', reply);
    }
  }
  assert.equal(checkFinalAnswer('−٢٫٥.', { expected: '-2.50' }).ok, true);
  assert.equal(checkFinalAnswer('9007199254740993', { expected: '9007199254740992' }).ok, false);
  assert.equal(checkFinalAnswer('“Roma\u0302nia”—yes.', { expected: 'România' }).ok, true);
  assert.equal(checkFinalAnswer('“No”.', { expected: 'no', mode: 'exact' }).ok, true);
  assert.equal(checkFinalAnswer('2.00', { expected: '2', mode: 'exact' }).ok, false);
});

test('checkFinalAnswer requires a standalone token, not a substring', () => {
  assert.equal(checkFinalAnswer('Nope.', { expected: 'no' }).ok, false);
  assert.equal(checkFinalAnswer('Not really.', { expected: 'no' }).ok, false);
  assert.equal(checkFinalAnswer('It has several moons, I think.', { expected: '2', accept: ['two'] }).ok, false);
  assert.equal(checkFinalAnswer('Mars has four moons.', { expected: 'mars has 2 moons', accept: ['2', 'two'] }).ok, false);
  assert.equal(checkFinalAnswer('yes', { expected: 'no' }).ok, false);
  assert.equal(checkFinalAnswer('', { expected: 'no' }).ok, false);
  // A plain failure is not a near-miss.
  assert.equal(checkFinalAnswer('It has several moons, I think.', { expected: '2' }).near, undefined);
});

test('checkFinalAnswer FAILS a too-long reply and flags the near-miss when the token led', () => {
  const marsVerbose = 'Mars has 2 moons. Fun detail: it is a rocky planet. Would you like to know more?';
  assert.deepEqual(checkFinalAnswer(marsVerbose, { expected: '2', accept: ['two'] }), { ok: false, matched: null, near: true });

  const notedVerbose = 'Noted, 45 it is, nice. I will remember that number. Anything else you need?';
  assert.deepEqual(checkFinalAnswer(notedVerbose, { expected: '45' }), { ok: false, matched: null, near: true });

  // The same content in 2 sentences still passes: length is the only complaint.
  assert.equal(checkFinalAnswer('Mars has 2 moons. Fun detail: it is a rocky planet.', { expected: '2' }).ok, true);
});

test('structured checks score a whole reply and compose on the same turn', () => {
  const expected = parseExpectedMd(readFileSync(p('eval/cases/classroom-moon-cards/expected.md'), 'utf8'));
  const [exact] = expected.checks;
  assert.deepEqual(exact, { turn: 3, expected: '2', accept: [], mode: 'exact' });
  assert.equal(checkFinalAnswer('“2”.', exact).ok, true);
  for (const reply of ['Mars has 2 moons.', '2. The end.', '2.5', '2e0', '']) {
    assert.equal(checkFinalAnswer(reply, exact).ok, false, reply);
  }

  const correction = expected.checks.filter((check) => check.turn === 6);
  function evaluate(reply) {
    return correction.map((check) => checkFinalAnswer(reply, check).ok);
  }
  assert.deepEqual(evaluate('Mars has two moons.'), [true, true, true]);
  assert.deepEqual(evaluate('Right. Mars has 2 moons.'), [true, true, false]);
  assert.deepEqual(evaluate('Mars has zero moons — Mars has 2 moons.'), [true, false, true]);
  assert.deepEqual(evaluate(''), [false, false, false]);
  assert.throws(() => parseExpectedMd('## Auto checks\n- turn 6 max sentences: many'), /Invalid auto check value/);
  assert.throws(() => parseExpectedMd('## Auto checks\n- turn 6 max sentence: 1'), /Invalid auto check/);
  const [minimum] = parseExpectedMd('## Auto checks\n- turn 6 min sentences: 2').checks;
  assert.equal(checkFinalAnswer('A fox slipped out of the gate.', minimum).ok, false);
  assert.equal(checkFinalAnswer('A fox slipped out of the gate. No one noticed.', minimum).ok, true);
  assert.throws(() => parseExpectedMd('## Auto checks\n- turn 6 min sentences: 0'), /Invalid auto check value/);
});

test('source and kind checks require a referenced finding spoken in the reply', () => {
  const circuit = Circuit.fromSop(`
@reply1 chat.reply moves=$move
@move discourse.move finding=$fact finding=$other finding=$story
@fact solve.finding kind=direct_fact text="Clay tablets survive." source_shard=culture/history source_wire=k.tablets
@other solve.finding kind=direct_fact text="Papyrus survives." source_shard=culture/history source_wire=k.papyrus
@story solve.finding kind=compose_story text="A fox wandered home."
@unused solve.finding kind=narrative_result text="Clay tablets survive." source_shard=culture/written source_wire=k.unused
`);
  const checks = parseExpectedMd('## Auto checks\n- turn 13 source shard: culture/\n- turn 13 finding kind: narrative_result accept: compose_story').checks;
  const reply = 'Clay tablets survive.';
  const replies = new Map([[13, reply]]);
  const captured = replyFindings(circuit, reply);
  assert.deepEqual(captured, [{ kind: 'direct_fact', shard: 'culture/history', wire: 'k.tablets' }]);
  assert.deepEqual(replyFindings(circuit, 'Clay tabletss survive.'), []);
  assert.deepEqual(replyFindings(circuit, 'A fox wandered home.'), [{ kind: 'compose_story' }]);
  const score = (evidence) => scoreReplyChecks(checks, replies, new Map([[13, evidence]])).checks.map(({ ok }) => ok);
  assert.deepEqual(score({ findings: captured }), [true, false]);
  assert.deepEqual(score({ findings: [{ kind: 'compose_story' }] }), [false, true]);
  assert.deepEqual(score({ findings: [] }), [false, false]);
  assert.deepEqual(score({ sources: [{ shard: 'culture/history', wire: 'k.tablets' }] }), [true, null]);
  assert.deepEqual(score({ sources: [{ shard: 42, wire: 'invalid' }] }), [null, null]);
  assert.deepEqual(score(undefined), [null, null]);
});

test('eval reader shares valid parses across discourse and single turns', async () => {
  const calls = [];
  const reader = memoizeEvalReader({
    async parse(text) {
      calls.push(text);
      if (text === '?') return { sop: null, valid: false, ms: 10 };
      return { sop: 'example', valid: true, ms: 10, candidates: [{ sop: 'example', candidateIndex: 0 }] };
    },
    async parseDiscourse() {
      return { sentences: [await this.parse('Mars.')] };
    },
  });
  const first = await reader.parse('Mars.');
  first.sop = 'changed';
  first.candidates[0].sop = 'changed';
  const { sentences } = await reader.parseDiscourse('Mars. Thanks!');
  assert.deepEqual(sentences, [{ sop: 'example', valid: true, ms: 0, candidates: [{ sop: 'example', candidateIndex: 0 }] }]);
  await reader.parse('?');
  await reader.parse('?');
  assert.deepEqual(calls, ['Mars.', '?', '?']);
  assert.equal(reader.cacheHits, 1);
  assert.equal(parseCliArgs(['--no-write']).writeArtifacts, false);
  assert.equal(parseCliArgs(['--judge-tasks']).judgeTasks, true);
});

test('formatFinalAnswerLine shows the first sentence plus the verdict tag', () => {
  assert.equal(formatFinalAnswerLine({ turn: 4, firstSentence: '2.', ok: true, near: false }), '- turn 4: 2. [PASS]');
  assert.equal(formatFinalAnswerLine({ turn: 3, firstSentence: 'No.', ok: false, near: false }), '- turn 3: No. [FAIL]');
  assert.equal(formatFinalAnswerLine({ turn: 4, firstSentence: 'Mars has 2 moons.', ok: false, near: true }), '- turn 4: Mars has 2 moons. [FAIL: near-miss]');
});

test('buildResponseMd holds the answers only — no transcripts', () => {
  const md = buildResponseMd({
    runAt: '2026-01-01T00:00:00.000Z',
    seed: 101,
    sections: [{
      heading: strategyHeading('decision-table', 'spacy'),
      finalAnswers: [
        { turn: 3, firstSentence: 'No \u2014 even though penguin is a bird, penguin cannot fly (penguin can swim).', ok: false, near: true },
        { turn: 4, firstSentence: '2.', ok: true, near: false },
      ],
      auto: { passed: 1, total: 2 },
    }],
  });
  assert.match(md, /^Run: 2026-01-01T00:00:00\.000Z \| seed 101/);
  assert.match(md, /## decision-table \(nlu: spacy\)/);
  assert.match(md, /Final answers:\n- turn 3: No \u2014 even though .* \[FAIL: near-miss\]\n- turn 4: 2\. \[PASS\]/);
  assert.match(md, /Auto: 1\/2/);
  assert.doesNotMatch(md, /Transcript/);
  assert.doesNotMatch(md, /user:/);
});

function minimalRun() {
  return {
    runAt: '2026-01-01T00:00:00.000Z',
    seed: 101,
    nlu: ['spacy'],
    strategies: ['decision-table', 'guided-synthesis'],
    cases: ['smoke'],
    results: {
      spacy: {
        smoke: {
          'decision-table': {
            auto: { passed: 1, total: 1, checks: [{ turn: 4, expected: 'mars has 2 moons', actual: 'Mars has 2 moons.', ok: true }] },
            naturalness: null,
            correctness: null,
            judgeNote: '',
          },
          'guided-synthesis': {
            auto: { passed: 0, total: 1, checks: [{ turn: 4, expected: 'mars has 2 moons', actual: 'Four, I think.', ok: false }] },
            naturalness: null,
            correctness: null,
            judgeNote: '',
          },
        },
      },
    },
  };
}

test('rescore uses saved replies and skips unavailable or changed conversations', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sop-eval-rescore-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const caseDir = join(dir, 'cases', 'smoke');
  mkdirSync(caseDir, { recursive: true });
  writeFileSync(join(caseDir, 'chat.md'), CHAT_FIXTURE);
  writeFileSync(join(caseDir, 'expected.md'), [
    '## Auto checks',
    '- turn 3 exact: no',
    '- turn 4 exact: 2',
  ].join('\n'));
  const saved = minimalRun();
  const slot = saved.results.spacy.smoke;
  slot['decision-table'].transcript = parseChatMd(CHAT_FIXTURE).turns.map((turn) => ({
    n: turn.n, user: turn.text, assistant: turn.n === 3 ? 'No.' : '2.',
  }));
  let result = rescoreRun(saved, { evalDir: dir });
  assert.deepEqual(result.coverage, { full: 1, legacy: 1, changed: 0, unavailable: 0 });
  assert.deepEqual(result.issues, ['spacy / smoke / guided-synthesis: no saved reply for turn(s) 3']);
  const rescored = result.run.results.spacy.smoke;
  assert.equal(rescored['decision-table'].auto.passed, 2);
  assert.equal(rescored['decision-table'].auto.total, 2);
  assert.equal(rescored['guided-synthesis'].auto.passed, 0);
  assert.equal(rescored['guided-synthesis'].auto.total, 1);
  assert.equal(rescored['guided-synthesis'].auto.unscored, 1);
  assert.equal(rescored['guided-synthesis'].auto.checks[0].ok, null);
  assert.equal(slot['decision-table'].auto.total, 1);

  writeFileSync(join(caseDir, 'chat.md'), CHAT_FIXTURE.replace('I also like penguins.', 'I like dolphins.'));
  result = rescoreRun(saved, { evalDir: dir });
  assert.equal(result.coverage.changed, 1);
  assert.match(result.issues[0], /saved conversation differs/);
  const changed = result.run.results.spacy.smoke['decision-table'].auto;
  assert.equal(changed.total, 0);
  assert.equal(changed.unscored, 2);
});

test('rescore CLI prints legacy coverage and strategy correctness without rewriting the saved run', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sop-eval-rescore-cli-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const savedPath = join(dir, 'saved.json');
  const saved = JSON.stringify(minimalRun());
  writeFileSync(savedPath, saved);
  const out = execFileSync(process.execPath, [p('eval/rescore-eval.mjs'), '--run', savedPath], { encoding: 'utf8' });
  assert.match(out, /2 legacy result\(s\)/);
  assert.match(out, /no saved reply for turn\(s\) 3/);
  assert.match(out, /decision-table: .* auto 1\/1 \(100%\) · 1 unscored/);
  assert.equal(readFileSync(savedPath, 'utf8'), saved);
});

test('rescore CLI defaults to the current wire report with an explicit legacy alias', () => {
  const root = p('eval');
  assert.equal(parseRescoreArgs([], root).runPath, join(root, 'wire', 'last-run.json'));
  assert.equal(parseRescoreArgs(['--legacy'], root).runPath, join(root, 'last-run.json'));
  assert.throws(() => parseRescoreArgs(['--legacy', '--run', 'another.json'], root));
  const args = [p('eval/rescore-eval.mjs')];
  const help = execFileSync(process.execPath, [...args, '--help'], { encoding: 'utf8' });
  assert.match(help, /Default: eval\/wire\/last-run\.json/);
  const legacy = execFileSync(process.execPath, [...args, '--legacy'], { encoding: 'utf8' });
  assert.match(legacy, /historical legacy report.*eval\/last-run\.json/);
});

test('rescore replaces stale wire outcome buckets and keeps missing evidence unscored', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sop-eval-rescore-wire-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const caseDir = join(dir, 'cases', 'smoke');
  mkdirSync(caseDir, { recursive: true });
  writeFileSync(join(caseDir, 'chat.md'), CHAT_FIXTURE);
  writeFileSync(join(caseDir, 'expected.md'), '## Auto checks\n- turn 3 exact: yes\n- turn 3 finding kind: direct_fact\n');
  const transcript = parseChatMd(CHAT_FIXTURE).turns.map(({ n, text }) => ({
    n, user: text, assistant: 'No.', wireChecks: [{ mode: 'exact', ok: true }],
    wireProof: { outcome: 'unsupported', deliveredTaskResult: false, stages: [], selectedReply: { status: 'missing' } },
  }));
  const saved = {
    nlu: ['spacy'], strategies: ['wire'], cases: ['smoke'], wireProof: { stale: true },
    results: { spacy: { smoke: { wire: { transcript, wireProof: { stale: true } } } } },
  };
  const { run } = rescoreRun(saved, { evalDir: dir });
  const summary = run.results.spacy.smoke.wire.wireProof;
  assert.deepEqual(summary.checksByOutcome.unsupported.positive, { passed: 0, measured: 1, unscored: 1 });
  assert.deepEqual(run.wireProof, summary);
  assert.equal(transcript[2].wireChecks[0].ok, true);
});

test('rescore distinguishes missing source evidence from missing saved replies', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sop-eval-rescore-source-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const caseDir = join(dir, 'cases', 'smoke');
  const cliChat = CHAT_FIXTURE.replace('Case: smoke', 'Case: smoke\nInput: cli');
  mkdirSync(caseDir, { recursive: true });
  writeFileSync(join(caseDir, 'chat.md'), cliChat);
  writeFileSync(join(caseDir, 'expected.md'), [
    '## Auto checks',
    '- turn 3 exact: no',
    '- turn 4 exact: 2',
    '- turn 4 source shard: culture/',
    '- turn 4 finding kind: narrative_result',
  ].join('\n'));
  const saved = minimalRun();
  const slot = saved.results.spacy.smoke;
  slot['decision-table'].input = 'cli';
  slot['decision-table'].transcript = parseChatMd(cliChat).turns.map((turn) => ({
    n: turn.n, user: turn.text, ...(turn.n === 4 ? { assistant: '2.' } : {}),
  }));
  const { coverage, issues, run } = rescoreRun(saved, { evalDir: dir });
  assert.deepEqual(coverage, { full: 1, legacy: 0, changed: 1, unavailable: 0 });
  assert.deepEqual(issues, [
    'spacy / smoke / decision-table: no saved reply for turn(s) 3',
    'spacy / smoke / decision-table: no saved reply evidence for turn(s) 4',
    'spacy / smoke / guided-synthesis: saved input profile differs from chat.md; replay required',
  ]);
  assert.deepEqual(run.results.spacy.smoke['decision-table'].auto.checks.map((check) => check.ok), [null, true, null, null]);
  slot['decision-table'].transcript.at(-1).sources = [];
  const withEmptyEvidence = rescoreRun(saved, { evalDir: dir });
  assert.deepEqual(withEmptyEvidence.run.results.spacy.smoke['decision-table'].auto.checks.map((check) => check.ok), [null, true, false, null]);
  slot['decision-table'].transcript.at(-1).findings = [{ kind: 'narrative_result', shard: 'culture/history', wire: 'k.story' }];
  const withFindings = rescoreRun(saved, { evalDir: dir });
  assert.deepEqual(withFindings.run.results.spacy.smoke['decision-table'].auto.checks.map((check) => check.ok), [null, true, true, true]);
});

test('mergeJudgeScores fills naturalness/correctness/judgeNote without mutating the input', () => {
  const run = minimalRun();
  const { run: merged, applied, warnings } = mergeJudgeScores(run, {
    smoke: { 'decision-table': { naturalness: 7, correctness: 8, note: 'warm and grounded' } },
  });
  assert.equal(warnings.length, 0);
  assert.equal(applied.length, 1);
  const slot = merged.results.spacy.smoke['decision-table'];
  assert.equal(slot.naturalness, 7);
  assert.equal(slot.correctness, 8);
  assert.equal(slot.judgeNote, 'warm and grounded');
  assert.equal(merged.results.spacy.smoke['guided-synthesis'].naturalness, null);
  assert.equal(run.results.spacy.smoke['decision-table'].naturalness, null);
});

test('mergeJudgeScores skips out-of-range scores and unknown slots with warnings', () => {
  const run = minimalRun();
  const bad = mergeJudgeScores(run, { smoke: { 'decision-table': { naturalness: 11, correctness: 8 } } });
  assert.equal(bad.applied.length, 0);
  assert.match(bad.warnings.join('\n'), /must be numbers in 1-10/);

  const old = { runAt: 'older run', naturalness: 7, correctness: 6 };
  const stale = mergeJudgeScores(run, { spacy: { smoke: { 'decision-table': old } } });
  assert.equal(stale.applied.length, 0);
  assert.match(stale.warnings.join(' '), /different run/);

  const unknown = mergeJudgeScores(run, { ghost: { 'decision-table': { naturalness: 5, correctness: 5 } } });
  assert.equal(unknown.applied.length, 0);
  assert.match(unknown.warnings.join('\n'), /no result slot for case "ghost"/);
});

test('apply-judge-scores CLI merges scores.json and regenerates last-run.md', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sop-eval-judge-'));
  try {
    const runPath = join(dir, 'last-run.json');
    const scoresPath = join(dir, 'scores.json');
    writeFileSync(runPath, JSON.stringify(minimalRun(), null, 2) + '\n');
    writeFileSync(scoresPath, JSON.stringify({
      smoke: {
        'decision-table': { naturalness: 7, correctness: 8, note: 'warm and grounded' },
        'guided-synthesis': { naturalness: 6, correctness: 4, note: 'wrong number' },
      },
    }, null, 2) + '\n');

    const out = execFileSync(process.execPath, [p('eval/apply-judge-scores.mjs'), '--run', runPath, '--scores', scoresPath], { encoding: 'utf8' });
    assert.match(out, /applied 2 judge score\(s\)/);

    const merged = JSON.parse(readFileSync(runPath, 'utf8'));
    assert.equal(merged.results.spacy.smoke['decision-table'].naturalness, 7);
    assert.equal(merged.results.spacy.smoke['guided-synthesis'].correctness, 4);

    const md = readFileSync(join(dir, 'last-run.md'), 'utf8');
    assert.match(md, /\| smoke \| auto 1\/1 · nat 7 · corr 8 \| auto 0\/1 · nat 6 · corr 4 \|/);
    assert.match(md, /decision-table: naturalness 7 · correctness 8 \(1\/1 judged\)/);
    assert.match(md, /guided-synthesis: naturalness 6 · correctness 4 \(1\/1 judged\)/);

    // Failure modes stay graceful: missing run file exits 1 with a hint.
    const missing = join(dir, 'nope.json');
    assert.equal(existsSync(missing), false);
    assert.throws(() => execFileSync(process.execPath, [p('eval/apply-judge-scores.mjs'), '--run', missing, '--scores', scoresPath], { encoding: 'utf8', stdio: 'pipe' }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// End-to-end: replays the smoke case through the LIVE NLU + one strategy.
// Slow (loads the NLU engine), so it only runs with RUN_EVAL_E2E=1:
//   RUN_EVAL_E2E=1 node --test test/eval-infra.test.mjs
// It works on a temporary copy of the cases so the repo's eval/ artifacts are untouched.
test('run-eval.mjs end-to-end on the smoke case (decision-table)', { skip: process.env.RUN_EVAL_E2E !== '1' }, async () => {
  const { runEval } = await import('../eval/run-eval.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'sop-eval-e2e-'));
  try {
    mkdirSync(join(dir, 'cases', 'smoke'), { recursive: true });
    copyFileSync(p('eval/cases/smoke/chat.md'), join(dir, 'cases', 'smoke', 'chat.md'));
    copyFileSync(p('eval/cases/smoke/expected.md'), join(dir, 'cases', 'smoke', 'expected.md'));

    const run = await runEval({ caseIds: 'smoke', strategies: 'decision-table', nlus: 'spacy', evalDir: dir, log: () => {} });
    assert.deepEqual(run.cases, ['smoke']);
    assert.deepEqual(run.strategies, ['decision-table']);
    const slot = run.results[run.nlu[0]].smoke['decision-table'];
    assert.equal(slot.auto.total, 2); // smoke checks turns 3 and 4
    assert.equal(typeof slot.auto.checks[0].actual, 'string');
    assert.equal(slot.auto.passed, slot.auto.checks.filter((c) => c.ok).length);
    assert.equal(slot.naturalness, null);
    assert.equal(slot.transcript.length, 4);
    const saved = JSON.parse(readFileSync(join(dir, 'last-run.json'), 'utf8'));
    assert.deepEqual(saved.results.spacy.smoke['decision-table'].transcript, slot.transcript);
    const rescored = rescoreRun(saved, { evalDir: dir });
    assert.equal(rescored.coverage.full, 1);
    assert.deepEqual(rescored.run.results.spacy.smoke['decision-table'].auto, slot.auto);

    const responseMd = readFileSync(join(dir, 'cases', 'smoke', 'response.md'), 'utf8');
    assert.match(responseMd, /## decision-table \(nlu: spacy\)/);
    assert.match(responseMd, /Auto: \d\/2/);
    assert.doesNotMatch(responseMd, /Transcript/);
    assert.ok(existsSync(join(dir, 'last-run.json')));
    assert.match(readFileSync(join(dir, 'last-run.md'), 'utf8'), /decision-table/);
    const taskFile = join(dir, 'judge', 'tasks', 'smoke.decision-table.md');
    assert.equal(existsSync(taskFile), false);
    await runEval({ caseIds: 'smoke', strategies: 'decision-table', nlus: 'hmm-rules', evalDir: dir, judgeTasks: true, log: () => {} });
    assert.ok(existsSync(taskFile));
    const taskMd = readFileSync(taskFile, 'utf8');
    assert.doesNotMatch(taskMd, /## Judge hints|## Auto checks|— PASS|— FAIL/);
    assert.match(taskMd, /"runAt":/);
    assert.match(taskMd, /## Transcript/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI replay saves original text, spelling changes, and spoken evidence for offline scoring',
  { skip: process.env.RUN_EVAL_E2E !== '1' }, async (t) => {
    const { runEval } = await import('../eval/run-eval.mjs');
    const dir = mkdtempSync(join(tmpdir(), 'sop-eval-cli-replay-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const caseDir = join(dir, 'cases', 'cli-replay');
    mkdirSync(caseDir, { recursive: true });
    writeFileSync(join(caseDir, 'chat.md'), '# CLI replay\nInput: cli\n## Turns\n1: WHo are you?\n2: Tell me a random fact.\n3: Write a story about a nice person named Nerali.\n');
    writeFileSync(join(caseDir, 'expected.md'), '## Auto checks\n- turn 1 contains: Olivaw\n- turn 2 source shard: culture/\n- turn 3 finding kind: narrative_result\n');
    const run = await runEval({
      caseIds: 'cli-replay', strategies: 'decision-table', nlus: 'hmm-rules', evalDir: dir,
      writeArtifacts: false, log: () => {},
    });
    const slot = run.results['hmm-rules']['cli-replay']['decision-table'];
    assert.equal(slot.input, 'cli');
    assert.equal(slot.transcript[0].user, 'WHo are you?');
    assert.equal(slot.transcript[0].cleanText, 'Who are you?');
    assert.ok(slot.transcript[1].findings.some(({ shard, wire }) => shard?.startsWith('culture/') && wire));
    assert.equal(slot.auto.passed, 3);
    const rescored = rescoreRun(JSON.parse(JSON.stringify(run)), { evalDir: dir });
    assert.deepEqual(rescored.issues, []);
    assert.deepEqual(rescored.run.results['hmm-rules']['cli-replay']['decision-table'].auto, slot.auto);
    assert.equal(existsSync(join(dir, 'last-run.json')), false);
  });

test('revision size uses the delivered replies and requires the earlier turn', () => {
  const { checks } = parseExpectedMd('## Auto checks\n- turn 2 longer than turn: 1\n- turn 2 min words: 4');
  const score = (...entries) => scoreReplyChecks(checks, new Map(entries)).checks.map(check => check.ok);
  assert.deepEqual(score([1, 'A bell rang.'], [2, 'A bright bell rang.']), [true, true]);
  assert.deepEqual(score([1, 'A bell rang.'], [2, 'A bell rang!']), [false, false]);
  assert.deepEqual(score([2, 'A bright bell rang.']), [null, true]);
  assert.throws(() => parseExpectedMd('## Auto checks\n- turn 3 longer than turn: 3'), /earlier turn/);
});
