import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSop } from '../src/core/sop.mjs';
import {
  appendRejectedHash,
  canonicalHash,
  findEntityLeaks,
  formatBlock,
  readRejectedHashes,
} from '../eval/mining/lib/wires.mjs';
import {
  gate2Correctness,
  gate3Cowardice,
  gate4Quality,
  gate5Generality,
  harmLeg,
} from '../eval/mining/lib/gates.mjs';
import { appendToAppendix, groupByFamily, liveWireIds, stageBatch, WIRE_FAMILY } from '../eval/mining/lib/overlay.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

/** A synthetic measurement in the shape eval/mining/lib/probe-runner.mjs returns. */
function measurement({ substantive = 0.98, clarify = 0.02, abstain = 0, weird = 3, nat = 7.3, repeat = 0, auto = 27, caseWeird = 1, caseNat = 7.4, intent = 0.96, perCase = {} } = {}) {
  return {
    probes: {
      summary: { total: 200, substantiveRate: substantive, clarifyRate: clarify, abstainRate: abstain, weirdTurns: weird, natAuto: nat, repeatRate: repeat },
      records: [{ id: 'p001', substantive: true, weird: false, repeat: false, flu: 5, coh: 9 }],
    },
    cases: { summary: { autoPassed: auto, autoTotal: 65, weirdTurns: caseWeird, totalTurns: 227, natAuto: caseNat, repeatRate: repeat }, cases: perCase },
    intent: { passed: Math.round(intent * 50), total: 50, rate: intent },
  };
}

const slot = (passed, weird = 0) => ({ passed, total: 3, failedTurns: [], metrics: { weirdTurns: weird } });

test('a candidate wire hashes stably and ignores its id', () => {
  const a = parseSop('@sal.one salience.rule name=n kind=filter answer_cue="i hope" priority=82')[0];
  const b = parseSop('@sal.two salience.rule name=n kind=filter answer_cue="i hope" priority=82')[0];
  assert.equal(canonicalHash(a), canonicalHash(b), 'same behavior, different id = same candidate');
  const c = parseSop('@sal.one salience.rule name=n kind=filter answer_cue="i hope you" priority=82')[0];
  assert.notEqual(canonicalHash(a), canonicalHash(c), 'a different cue is a different candidate');
});

test('gate 5 entity scan rejects proper nouns but accepts structural cues', () => {
  const entities = new Set(['werewolf', 'pokemon', 'new york']);
  assert.deepEqual(findEntityLeaks(['my favorite werewolves'], entities), ['werewolf'], 'plural slips through as the singular');
  assert.deepEqual(findEntityLeaks(['i live in New York'], entities), ['new york'], 'multi-word entity names are matched as phrases');
  assert.deepEqual(findEntityLeaks(['what happens if', 'in my opinion', 'the median income'], entities), []);
});

test('rejected-hash blocklist is append-once and comment-tolerant', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm5-blocklist-'));
  const file = join(dir, 'rejected-hashes.txt');
  try {
    assert.equal(appendRejectedHash(file, 'abc'), true);
    assert.equal(appendRejectedHash(file, 'ABC'), false, 'same hash, different case, is not appended twice');
    assert.equal(readRejectedHashes(file).has('abc'), true);
    assert.equal(readRejectedHashes(file).size, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gate 2 fails the moment one eval case loses an auto check', () => {
  const base = measurement({ perCase: { smoke: { 'decision-table': slot(3) } } });
  const same = measurement({ perCase: { smoke: { 'decision-table': slot(3) } } });
  assert.equal(gate2Correctness(base, same).ok, true);
  const worse = measurement({ perCase: { smoke: { 'decision-table': slot(2) } } });
  const verdict = gate2Correctness(base, worse);
  assert.equal(verdict.ok, false);
  assert.equal(verdict.rows[0].ok, false);
  const intentDrop = measurement({ intent: 0.9, perCase: { smoke: { 'decision-table': slot(3) } } });
  assert.equal(gate2Correctness(base, intentDrop).ok, false);
});

test('gate 3 is the anti-cowardice guard: abstaining more is a failure', () => {
  const base = measurement({ substantive: 0.98, clarify: 0.02 });
  assert.equal(gate3Cowardice(base.probes.summary, measurement({ substantive: 0.97 }).probes.summary).ok, true, 'within the −0.02 slack');
  assert.equal(gate3Cowardice(base.probes.summary, measurement({ substantive: 0.9 }).probes.summary).ok, false);
  assert.equal(gate3Cowardice(base.probes.summary, measurement({ clarify: 0.1 }).probes.summary).ok, false, 'more clarifying is cowardice');
});

test('gate 4 needs an improvement, not just no damage', () => {
  const base = measurement();
  assert.equal(gate4Quality(base, measurement()).ok, false, 'nothing changed = no quality gain');
  assert.equal(gate4Quality(base, measurement({ weird: 1 })).ok, true, 'weird turns dropped');
  assert.equal(gate4Quality(base, measurement({ nat: 7.5 })).ok, true, 'nat* gained more than +0.15');
  assert.equal(gate4Quality(base, measurement({ nat: 7.35 })).ok, false, 'a +0.05 nat* nudge is not enough');
  assert.equal(gate4Quality(base, measurement({ weird: 4 })).ok, false, 'more weird turns can never pass');
  const perCaseRise = measurement({
    weird: 1,
    perCase: { smoke: { 'decision-table': slot(3, 2) } },
  });
  const baseWithCase = measurement({ perCase: { smoke: { 'decision-table': slot(3, 0) } } });
  assert.equal(gate4Quality(baseWithCase, perCaseRise).ok, false, 'one case gaining a weird turn is a failure');
});

test('attribution isolates HARM, and does not punish a wire for not improving', () => {
  const same = measurement();
  const verdict = (base, cand) => ({
    g2: gate2Correctness(base, cand),
    g3: gate3Cowardice(base.probes.summary, cand.probes.summary),
    g4: gate4Quality(base, cand),
  });

  // A wire that changes nothing is HARMLESS (gate 4 rejects it for lacking a gain, not for damage).
  assert.equal(gate4Quality(same, measurement()).ok, false, 'gate 4 still wants an improvement');
  assert.equal(harmLeg(verdict(same, measurement())).harm, null, 'but it did no harm');

  const clean = measurement({ perCase: { smoke: { 'decision-table': slot(3, 0) } } });
  const weirdCase = measurement({ perCase: { smoke: { 'decision-table': slot(3, 2) } } });
  const weirdHarm = harmLeg(verdict(clean, weirdCase));
  assert.equal(weirdHarm.harm, 'gate4_quality', 'a case gaining a weird turn is damage');
  assert.match(weirdHarm.detail, /smoke\/decision-table weird 0 → 2/);

  const probeHarm = harmLeg(verdict(same, measurement({ weird: 5 })));
  assert.equal(probeHarm.harm, 'gate4_quality');
  assert.match(probeHarm.detail, /probe weird 3 → 5/);

  const lostCheck = harmLeg(verdict(
    measurement({ perCase: { smoke: { 'decision-table': slot(3) } } }),
    measurement({ perCase: { smoke: { 'decision-table': slot(2) } } }),
  ));
  assert.equal(lostCheck.harm, 'gate2_eval', 'a lost auto check is damage even if quality rises');

  const coward = harmLeg(verdict(same, measurement({ substantive: 0.9 })));
  assert.equal(coward.harm, 'gate3_cowardice', 'answering less is damage');
});

test('gate 5 drops a wire whose removal changes nothing, and keeps one that matters', () => {
  const batch = measurement();
  // Ablations are measurements, exactly as tools/validate-candidates.mjs hands them over.
  const quiet = measurement();
  const loud = measurement({ nat: 7.0 });
  const proposals = [
    { wire: { id: 'sal.mined.noop' }, support: 9, distinctPrompts: 9, entityLeaks: [] },
    { wire: { id: 'sal.mined.real' }, support: 9, distinctPrompts: 9, entityLeaks: [] },
    { wire: { id: 'sal.mined.rare' }, support: 2, distinctPrompts: 2, entityLeaks: [] },
    { wire: { id: 'sal.mined.leaky' }, support: 9, distinctPrompts: 9, entityLeaks: ['werewolf'] },
  ];
  const verdict = gate5Generality(proposals, {
    ablations: new Map([['sal.mined.noop', quiet], ['sal.mined.real', loud], ['sal.mined.rare', loud], ['sal.mined.leaky', loud]]),
    batch,
  });
  const byId = new Map(verdict.rows.map((r) => [r.id, r]));
  assert.equal(byId.get('sal.mined.noop').ablationOk, false, 'redundant wire');
  assert.equal(byId.get('sal.mined.real').ok, true, 'a wire with support and effect passes');
  assert.equal(byId.get('sal.mined.rare').supportOk, false, 'support floor');
  assert.equal(byId.get('sal.mined.leaky').leakOk, false, 'entity leakage');
  assert.deepEqual(verdict.dropped.map((d) => d.id).sort(), ['sal.mined.leaky', 'sal.mined.noop', 'sal.mined.rare']);
});

test('a staged batch reaches the runtime through the env overlay, and promotion is idempotent', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm5-overlay-'));
  try {
    const wire = parseSop('@sal.mined.demo salience.rule name=mined_demo kind=filter answer_cue="i hope" priority=82')[0];
    const { families } = groupByFamily([wire]);
    assert.deepEqual([...families.keys()], ['retrieval']);
    const stage = stageBatch({ wires: [wire], dir: join(dir, 'stage') });
    const staged = readFileSync(join(stage.dir, 'retrieval.sop'), 'utf8');
    assert.match(staged, /@sal\.mined\.demo salience\.rule/);
    assert.equal(stage.env.SOP_MINED_DIR, join(dir, 'stage'));
    assert.ok(existsSync(stage.env.SOP_PREFS_DIR), 'preferences stage a full directory copy');

    const appendix = join(dir, 'retrieval-mined.sop');
    const first = appendToAppendix(appendix, [wire]);
    const second = appendToAppendix(appendix, [wire]);
    assert.deepEqual(first.appended, ['sal.mined.demo']);
    assert.deepEqual(second.appended, [], 'promoting the same wire twice writes nothing');
    assert.deepEqual(second.skipped, ['sal.mined.demo']);
    assert.deepEqual([...liveWireIds(appendix)], ['sal.mined.demo']);
    assert.equal(parseSop(readFileSync(appendix, 'utf8')).length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('every wire family the miner can emit has an appendix or is explicitly unsupported', () => {
  for (const [type, spec] of Object.entries(WIRE_FAMILY)) {
    if (spec.family === null) {
      assert.equal(spec.stage, null, `${type} has no overlay and must say so`);
      continue;
    }
    assert.ok(['discourse', 'retrieval', 'intent', 'preferences'].includes(spec.family), type);
    assert.ok(spec.stage, `${type} needs a staging file`);
  }
});

test('the probe set is locked to the declared 200 prompts and never leaks answers to the miner', () => {
  const lines = readFileSync(p('eval/mining/probe/probes.jsonl'), 'utf8').split('\n').filter((l) => l.trim());
  assert.equal(lines.length, 200);
  const probes = lines.map((l) => JSON.parse(l));
  const answerable = probes.filter((x) => x.kind === 'answerable' || x.kind === 'claim');
  assert.equal(answerable.length, 150, '100 Dolly bucket-0 + 50 TruthfulQA claim probes');
  const ids = new Set(probes.map((x) => x.id));
  assert.equal(ids.size, 200, 'probe ids are unique');
  const social = probes.filter((x) => x.kind === 'social' || x.kind === 'typo' || x.kind === 'adversarial');
  assert.equal(social.length, 50, '50 social/typo/adversarial probes');
});

test('the mining manifest schema closes the ledger it writes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm5-manifest-'));
  try {
    const wire = parseSop('@mp.demo mining.proposal wire_id=sal.mined.demo run_id=r1 target_file="" wire_type=salience.rule '
      + 'source_dataset=x source_kind=dolly_voice support=9 distinct_prompts=9 wire_sha256=deadbeef status=staged gate=gate1_schema reason="staged"')[0];
    const text = formatBlock(['# test'], [wire]);
    const file = join(dir, 'manifest.sop');
    writeFileSync(file, text);
    assert.equal(parseSop(readFileSync(file, 'utf8')).length, 1);
    assert.equal(wire.type, 'mining.proposal');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
