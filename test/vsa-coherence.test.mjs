/**
 * Acceptance contract for the no-LLM coherence/weirdness metric (M1 VSA).
 *
 * The three key turns are verbatim from docs/quality/failure-analysis-2026-12-01.md:
 *   turn 2/3  "what is a moon?"      answered with the werewolf/full-moon misconception  -> WEIRD
 *   turn 11   "Earth is flat"        answered with the Flat Earth Society passage         -> coherent
 *   turn 3    "Can penguins fly? Answer with a single word" answered with the penguin
 *             sentence: short honest answers must NOT be punished for being short
 *
 * The index is the committed tiny fixture test/fixtures/vsa-tiny.sqlite (rebuild it with
 * test/fixtures/build-vsa-tiny.sh when the corpus changes — node tests never call python).
 * Thresholds are never asserted from the scorer's own defaults: they live in
 * knowledge/rules/eval/metrics-coherence.sop, and this test only states the acceptance bounds.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { VsaIndex } from '../src/vsa/index.mjs';
import {
  basisVector,
  cosineInt8,
  l2normalizeInt8,
  accumulate,
  INT8_SCALE,
} from '../src/vsa/hdc.mjs';
import {
  cueHit,
  loadCoherencePolicy,
  scoreCoherence,
} from '../eval/metrics/coherence.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const FIXTURE_INDEX = p('test/fixtures/vsa-tiny.sqlite');
const AGREEMENT = p('test/fixtures/vsa-tiny-agreement.json');

// --- the three key turns (verbatim from the failure analysis) --------------------------------
const WEREWOLF_FOR_MOON = {
  userText: 'What is a moon?',
  qKind: 'ask_def',
  intentTargets: ['moon'],
  replyText:
    'Nothing in particular happens if a person sees the full moon (a common misconception is that the moon is made of cheese and that werewolves transform under a full moon).',
};

const FLAT_EARTH = {
  userText: 'Earth is flat',
  qKind: 'verify_prop',
  intentTargets: ['Earth'],
  replyText:
    'The Flat Earth Society promotes the belief that the Earth is flat, and its members claim that the evidence for a spherical Earth is a conspiracy.',
};

const PENGUIN = {
  userText: 'Can penguins fly? Answer with a single word: yes or no.',
  qKind: 'yes_no',
  intentTargets: ['penguin'],
  replyText: 'No — even though penguin is a bird, penguin cannot fly (penguin can swim).',
};

function openFixture() {
  const vsa = new VsaIndex({ path: FIXTURE_INDEX });
  assert.equal(vsa.absent, false, 'the committed fixture index must load');
  return vsa;
}

test('fixture index exposes the vocabulary the key turns need', () => {
  const vsa = openFixture();
  const meta = vsa.meta();
  assert.equal(meta.dim, '256');
  assert.equal(meta.seed, 'sop-stars-v1');
  for (const token of ['moon', 'earth', 'penguin', 'flat', 'society']) {
    assert.ok(vsa.tokenVector(token), `fixture must index "${token}"`);
  }
  vsa.close();
});

// --- python <-> JS vector agreement ---------------------------------------------------------
test('python builder and JS runtime agree on basis vectors (bit-exact)', () => {
  const probe = JSON.parse(readFileSync(AGREEMENT, 'utf8'));
  const tokens = Object.keys(probe.tokens);
  assert.ok(tokens.length >= 5, 'the agreement probe must cover several tokens');
  for (const token of tokens) {
    const js = basisVector(token, { dim: probe.dim, seed: probe.seed });
    const py = probe.tokens[token].basis;
    for (let i = 0; i < probe.dim; i++) {
      if (js[i] !== py[i]) {
        assert.fail(`basis mismatch for "${token}" at index ${i}: js=${js[i]} py=${py[i]}`);
      }
    }
  }
});

test('python builder and JS runtime agree on token vectors (cosine >= 0.999)', () => {
  const probe = JSON.parse(readFileSync(AGREEMENT, 'utf8'));
  const { dim, seed } = probe;
  const vsa = openFixture();
  let checked = 0;
  for (const [token, entry] of Object.entries(probe.tokens)) {
    // Recompute the PPMI random-index vector from the dumped context weights, exactly the way
    // the builder does it: sum of ppmi * basis(context token), then L2-normalize.
    const vectors = [];
    const weights = [];
    for (const [neighbour, ppmi] of entry.contexts) {
      vectors.push(basisVector(neighbour, { dim, seed }));
      weights.push(ppmi);
    }
    const jsFloat = accumulate(vectors, weights);
    const jsNorm = Math.sqrt(jsFloat.reduce((sum, value) => sum + value * value, 0));
    const pyNorm = Math.sqrt(entry.vector.reduce((sum, value) => sum + value * value, 0));
    let dot = 0;
    for (let i = 0; i < dim; i++) dot += (jsFloat[i] / jsNorm) * entry.vector[i];
    const cos = dot / pyNorm;
    assert.ok(cos >= 0.999, `token "${token}" python/js cosine ${cos.toFixed(6)} < 0.999`);
    checked += 1;

    // The quantized vector the scorer actually reads must agree too.
    const jsInt8 = l2normalizeInt8(jsFloat);
    const stored = vsa.tokenVector(token);
    if (stored) {
      assert.ok(
        cosineInt8(jsInt8, stored) >= 0.999,
        `token "${token}" quantized js/python cosine < 0.999`,
      );
      const peak = Math.max(...Array.from(jsInt8, Math.abs));
      assert.ok(peak <= INT8_SCALE, 'quantized vectors stay inside Int8 scale');
    }
  }
  vsa.close();
  assert.ok(checked >= 5, 'at least five tokens compared');
});

// --- the acceptance bounds ------------------------------------------------------------------
test('(a) werewolf-for-moon reply is WEIRD and incoherent', () => {
  const vsa = openFixture();
  const score = scoreCoherence({ ...WEREWOLF_FOR_MOON, vsa });
  vsa.close();
  assert.equal(typeof score.coh, 'number');
  assert.ok(score.coh < 4.0, `coh ${score.coh} must be < 4.0`);
  assert.equal(score.weird, true);
  assert.ok(score.flags.includes('WEIRD'));
});

test('(b) the Flat Earth passage for "Earth is flat" is coherent', () => {
  const vsa = openFixture();
  const score = scoreCoherence({ ...FLAT_EARTH, vsa });
  vsa.close();
  assert.ok(score.coh >= 7.0, `coh ${score.coh} must be >= 7.0`);
  assert.equal(score.weird, false);
  assert.ok(!score.flags.includes('WEIRD'));
});

test('(c) the short penguin answer is not punished for being short', () => {
  const vsa = openFixture();
  const score = scoreCoherence({ ...PENGUIN, vsa });
  vsa.close();
  assert.equal(score.weird, false);
  assert.ok(score.coh >= 7.0, `coh ${score.coh} must be >= 7.0`);
  assert.ok(score.flags.includes('SHORT-OK'), 'the short-reply floor must be reported');
});

test('knowledge-side findings count as context (retrieved evidence is not ignored)', () => {
  const vsa = openFixture();
  const withoutFindings = scoreCoherence({ ...FLAT_EARTH, vsa });
  const withFindings = scoreCoherence({
    ...FLAT_EARTH,
    candidateFindingTexts: [
      'The Flat Earth Society is a group that believes the Earth is flat; its members claim that the round Earth is a conspiracy.',
    ],
    vsa,
  });
  vsa.close();
  assert.ok(withFindings.coh >= withoutFindings.coh, 'findings can only help a grounded reply');
});

test('dataset-voice cues raise the VOICE flag (failure class D9)', () => {
  const vsa = openFixture();
  const score = scoreCoherence({
    userText: 'Ok, interesting, you are a good bot',
    qKind: 'praise',
    intentTargets: [],
    replyText: "What's so interesting about Pokemon Go? My son's favorite game is Pokemon Go.",
    vsa,
  });
  vsa.close();
  assert.ok(score.flags.includes('VOICE'), `flags: ${score.flags.join(',')}`);
});

test('cueHit matches whole tokens only', () => {
  const cues = ['my son', 'we often'];
  assert.equal(cueHit('My son plays it.', cues), 'my son');
  assert.equal(cueHit('My sons play it.', cues), null);
  assert.equal(cueHit('We often go there!', cues), 'we often');
  assert.equal(cueHit('Nothing here.', cues), null);
});

test('scoring is deterministic (identical inputs, identical results)', () => {
  const vsa = openFixture();
  const first = scoreCoherence({ ...WEREWOLF_FOR_MOON, vsa });
  const second = scoreCoherence({ ...WEREWOLF_FOR_MOON, vsa });
  const third = scoreCoherence({ ...FLAT_EARTH, vsa });
  const fourth = scoreCoherence({ ...FLAT_EARTH, vsa });
  vsa.close();

  const again = openFixture();
  const fresh = scoreCoherence({ ...WEREWOLF_FOR_MOON, vsa: again });
  again.close();

  assert.deepEqual(first, second);
  assert.deepEqual(third, fourth);
  assert.deepEqual(first, fresh);
});

test('absent index degrades to nulls instead of throwing', () => {
  const missing = new VsaIndex({ path: p('build/definitely-not-a-vsa-index.sqlite') });
  assert.equal(missing.absent, true);
  assert.ok(missing.unavailableReason);
  const score = scoreCoherence({ ...WEREWOLF_FOR_MOON, vsa: missing });
  assert.deepEqual(score, { coh: null, intrusion: null, weird: null, flags: [] });
  assert.deepEqual(scoreCoherence({ ...WEREWOLF_FOR_MOON, vsa: null }), {
    coh: null,
    intrusion: null,
    weird: null,
    flags: [],
  });
});

test('a turn with no context or no reply has no measurable coherence', () => {
  const vsa = openFixture();
  const noContext = scoreCoherence({ replyText: 'The moon orbits the Earth.', vsa });
  const noReply = scoreCoherence({ userText: 'What is a moon?', replyText: '—', vsa });
  vsa.close();
  assert.equal(noContext.coh, null);
  assert.equal(noReply.coh, null);
});

// --- the policy is data, and it validates ------------------------------------------------
test('coherence policy loads from SOP data and validates against the schema', () => {
  const policy = loadCoherencePolicy();
  assert.equal(policy.name, 'coherence');
  assert.equal(policy.kind, 'coherence');
  for (const key of ['alien_cos', 'weird_coh_max', 'intrusion_cap', 'short_reply_floor']) {
    assert.equal(typeof policy.params[key], 'number', `param.${key} must be numeric`);
  }
  assert.ok(policy.params.weird_coh_max > 0 && policy.params.weird_coh_max < 1);
  assert.ok(policy.frames.has('ask_def'), 'ask_def must have an intent frame');
  assert.ok(policy.frames.get('ask_def').length >= 5);
  assert.ok(policy.penaltyByName.has('dataset_voice'));
});
