import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Circuit } from '../src/core/circuit.mjs';
import { createRng } from '../src/core/rng.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { readFileSync } from 'node:fs';
import { KnowledgeCatalog, SaliencePolicy } from '../src/knowledge/catalog.mjs';
import { PreferenceStore } from '../src/knowledge/preferences.mjs';
import { DiscourseRealizer } from '../src/realize/realizer.mjs';
import {
  commitTurnToSession,
  filterFindings,
  loadDiscourseConstraints,
  opChatReply,
  turnExemptions,
  turnIntents,
  turnTargets,
} from '../src/rewriters/transforms.mjs';

/**
 * The naturalness quality rules as DATA, exercised through their real consumers:
 *   knowledge/rules/retrieval/salience.sop   -> SaliencePolicy + KnowledgeCatalog.matchPracticalQa
 *   knowledge/rules/discourse/constraints.sop -> filterFindings / chat.reply pipeline
 *   knowledge/preferences/style.sop           -> the pref.repeat / pref.acknowledgments knobs
 *
 * Fixtures are inline circuits + the real pattern data, so the file stays fast. The one end-to-end
 * case (live NLU + knowledge build) is env-gated, consistent with the other live tests here.
 */

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const PATTERN_FILES = [p('knowledge/rules/discourse/patterns.sop')];
const SALIENCE_FILE = p('knowledge/rules/retrieval/salience.sop');

// ---------------------------------------------------------------------------
// Fixture helpers
// ---------------------------------------------------------------------------

function addQuestion(circuit, kind, attr = null) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('tq'), 'turn.question', { kind, attr }, { kind: 'atom', attr: 'atom' }));
}

function addIntent(circuit, { kind, scope = null, args = {} }) {
  const attrs = { kind, 'arg.target_scope': scope };
  for (const [k, v] of Object.entries(args)) attrs[k] = v;
  return circuit.addWire(circuit.makeWire(circuit.nextId('ti'), 'turn.intent', attrs,
    { kind: 'atom', 'arg.target_scope': 'atom' }));
}

function addEntity(circuit, { name, known = 'true', origin = null, confidence = null }) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('te'), 'turn.entity', {
    name,
    known,
    origin,
    confidence,
  }, {
    name: 'atom', known: 'atom', origin: 'atom', confidence: 'atom',
  }));
}

function addCue(circuit, value) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('lc'), 'lex.cue', {
    kind: 'intent', value, token: value, means: value,
  }, { kind: 'atom', value: 'atom', token: 'string', means: 'atom' }));
}

function addFinding(circuit, { kind = 'direct_fact', entity, attr = null, val = null, text, shard = 'k.words/shards/x', wire = null }) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind, entity, attr, val, text,
    source_shard: shard,
    source_wire: wire,
  }, {
    kind: 'atom', entity: 'atom', attr: 'atom', val: 'string', text: 'string',
    source_shard: 'string', source_wire: 'atom',
  }));
}

/** A catalog that knows nothing: the "nothing resolved" state without the knowledge build. */
function emptyCatalog() {
  return { lookup: () => null };
}

function emptySession(extra = {}) {
  return {
    userName: null,
    focus: [],
    said: [],
    deliveredSentences: [],
    usedOpeners: [],
    history: [],
    memory: { likes: [], facts: [] },
    ...extra,
  };
}

function prefsFrom(body) {
  const dir = mkdtempSync(join(tmpdir(), 's2a-quality-prefs-'));
  writeFileSync(join(dir, 'quality.sop'), body);
  return { store: new PreferenceStore({ dir }), cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

function runReply(circuit, session, { prefs = null, seed = 7, catalog = null } = {}) {
  const ctx = {
    realizer: new DiscourseRealizer(PATTERN_FILES),
    session,
    rng: createRng(seed),
    catalog,
    prefs,
    text: session.currentText || '',
  };
  opChatReply({ circuit, ctx, wave: 1 });
  return attrFirst(circuit.get('reply1'), 'text', '');
}

// ---------------------------------------------------------------------------
// 1. Salience policy: the data the ranker consumes (no thresholds in JS)
// ---------------------------------------------------------------------------

test('salience policy loads from SOP data and exposes the definition-first order', () => {
  const policy = SaliencePolicy.load({ filePath: SALIENCE_FILE });
  assert.ok(policy.rules.length >= 8, `expected the full policy, got ${policy.rules.length}`);

  const sources = policy.definitionSources('ask_def');
  assert.ok(sources.length >= 2, 'definition families are declared for ask_def');
  assert.equal(sources[0].world, 'k.words');
  assert.ok(sources[0].attrs.includes('gloss'));
  assert.ok(sources.some((s) => s.world === 'k.culture'));

  // Practical-QA eligibility for a definition question: two distinct content stems, a score floor,
  // single-token hits only inside the everyday-guides carve-out.
  assert.equal(policy.minMatchedContentTokens('ask_def'), 2);
  assert.ok(policy.minScore('ask_def') > 0);
  assert.equal(policy.allowSingle('ask_def'), 'guide');
  assert.ok(policy.scoreFloor('ask_def') > 0);

  // Myth rows answer claim checks; a definition question demotes them instead of dropping them.
  assert.equal(policy.allowsMyth('ask_def'), false);
  assert.equal(policy.allowsMyth('verify_prop'), true);
  assert.equal(policy.mythOnViolation('ask_def'), 'demote');

  // A social / command / epistemic turn never retrieves; a mixed factual turn still does.
  assert.equal(policy.allowsRetrieval(['praise']), false);
  assert.equal(policy.allowsRetrieval(['critique']), false);
  assert.equal(policy.allowsRetrieval(['epistemic_check']), false);
  assert.equal(policy.allowsRetrieval(['command']), false);
  assert.equal(policy.allowsRetrieval(['instruct']), false);
  assert.equal(policy.allowsRetrieval(['ask_question']), true);
  assert.equal(policy.allowsRetrieval(['ask_question', 'praise']), true);

  // Benchmark artefacts are answer-text cues carried as data, not JS phrase lists.
  assert.equal(policy.isArtifactAnswer('my son loves that game'), true);
  assert.equal(policy.isArtifactAnswer('the natural satellite of the Earth'), false);
  assert.ok(policy.minEntityConfidence() > 0 && policy.minEntityConfidence() <= 1);
});

test('the salience policy is schema-validated (a bad row fails loudly)', () => {
  const dir = mkdtempSync(join(tmpdir(), 's2a-salience-'));
  try {
    const bad = join(dir, 'salience.sop');
    writeFileSync(bad, '@sal.bad salience.rule name=bad kind=prefer source="k.words:gloss" mystery=1\n');
    assert.throws(() => SaliencePolicy.load({ filePath: bad }), /Invalid salience\.rule data/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('catalog ranking consumes the salience data: definition families first, dataset QA gated', async () => {
  const catalog = new KnowledgeCatalog({ storage: 'memory' });
  try {
    // Definition-first: the gloss family answers "what is a moon?".
    const moon = catalog.lookup('moon');
    assert.ok(moon, 'the catalog resolves moon');
    const def = catalog.definitionFor(moon, 'ask_prop');
    assert.equal(def.attr, 'gloss');
    assert.match(def.val, /satellite/i);

    // A single content token can never answer a definition question (the werewolf row is exactly
    // this shape: one shared token with the question).
    const singleToken = catalog.matchPracticalQa({ tokens: ['what', 'is', 'a', 'moon'], qType: 'what', qKind: 'ask_prop' });
    assert.deepEqual(singleToken, [], `a one-token lexical brush must not answer a definition: ${JSON.stringify(singleToken.map((m) => m.wireId))}`);

    // The same tokens for a claim check may match a misconception row, and its note is shown.
    const mythQuestion = catalog.matchPracticalQa({
      tokens: ['watermelon', 'seeds', 'eat'],
      qType: 'what',
      qKind: 'verify_prop',
    });
    assert.ok(mythQuestion.length >= 1, 'a myth row is eligible for a claim check');
    assert.ok(mythQuestion[0].myth, 'the misconception note is kept for a claim check');

    // For a definition question the same row may answer but never carries the misconception note
    // (on_violation=demote): a definition never ends in "a common misconception is …".
    const demoted = catalog.matchPracticalQa({ tokens: ['watermelon', 'seeds', 'eat'], qType: 'what', qKind: 'ask_prop' });
    for (const row of demoted) assert.equal(row.myth, '', 'the myth note is withheld outside a claim check');

    // Benchmark-artifact voice is filtered out of answer position.
    assert.equal(catalog.salience.isArtifactAnswer('my friends and I often play that'), true);
    for (const row of catalog.matchPracticalQa({ tokens: ['pokemon', 'game', 'interesting'], qType: 'what' })) {
      assert.equal(catalog.salience.isArtifactAnswer(`${row.answer} ${row.detail}`), false);
    }
  } finally {
    catalog.close();
  }
});

// ---------------------------------------------------------------------------
// 2. Anti-repeat across a session (D2) + the final-answer exemption
// ---------------------------------------------------------------------------

function repeatCircuit() {
  const circuit = new Circuit();
  addQuestion(circuit, 'ask_prop', 'moons');
  addEntity(circuit, { name: 'Mars' });
  addFinding(circuit, { entity: 'Mars', attr: 'moons', val: '2', text: 'Mars has 2 moons', shard: 'k.space/shards/solar-system' });
  return circuit;
}

test('a fact re-asked three times is never re-emitted verbatim, and the session says so', () => {
  const session = emptySession();
  const replies = [];
  for (let turn = 0; turn < 3; turn += 1) {
    session.currentText = 'How many moons does Mars have?';
    const circuit = repeatCircuit();
    const text = runReply(circuit, session);
    commitTurnToSession(session, circuit, { text: session.currentText, replyText: text });
    replies.push(text);
  }

  assert.match(replies[0], /Mars has 2 moons/, 'the first answer states the fact');
  assert.doesNotMatch(replies[1], /Mars has 2 moons/, `the second reply must not repeat the first: ${replies[1]}`);
  assert.doesNotMatch(replies[2], /Mars has 2 moons/, `the third reply must not repeat either: ${replies[2]}`);
  // Everything was said: the declared fallback move is the already-covered one, never a nudge.
  assert.match(replies[2], /already|said what I have|touched on|repeat/i, `fallback move: ${replies[2]}`);
  assert.deepEqual(new Set(replies).size, replies.length, 'no two replies are identical');
});

test('the final-answer exemption still answers a fact the session already delivered', () => {
  const session = emptySession();
  session.currentText = 'How many moons does Mars have?';
  const first = repeatCircuit();
  const firstText = runReply(first, session);
  commitTurnToSession(session, first, { text: session.currentText, replyText: firstText });

  // A bare-token re-ask is exempt from every anti-repeat deny rule (unless=final_answer).
  session.currentText = 'How many moons does Mars have? Answer with one word.';
  const second = repeatCircuit();
  addCue(second, 'final_answer');
  const text = runReply(second, session);
  assert.match(text, /2/, `the exempted answer is still emitted: ${text}`);
  assert.doesNotMatch(text, /\?/, 'no follow-up under final-answer discipline');
});

// The gate exists so an OPEN REMARK does not re-say a topic (the owner's "who do you miss?" turn
// was refused as a repetition of an earlier answer). A turn that ASKS something must always be
// answered: the exemption is computed from the wires, and the gate still guards remarks.
test('the anti-repeat gate stands down for a question intent and still guards open remarks', () => {
  // An ask_question intent grants the exemption from the wires alone…
  const asking = repeatCircuit();
  addIntent(asking, { kind: 'ask_question' });
  assert.equal(turnExemptions({ circuit: asking, intents: turnIntents(asking) }).has('question_intent'), true);

  // …and so does a capability-carrying intent (a request that names its own answer op).
  const capability = repeatCircuit();
  addIntent(capability, { kind: 'instruct', args: { 'arg.cap': 'text.compose' } });
  assert.equal(turnExemptions({ circuit: capability, intents: turnIntents(capability) }).has('question_intent'), true);

  // A social remark keeps the protection: no question shape, no capability.
  const remark = repeatCircuit();
  addIntent(remark, { kind: 'smalltalk' });
  assert.equal(turnExemptions({ circuit: remark, intents: turnIntents(remark) }).has('question_intent'), false);

  // End to end: re-asking the fact answers it even though the session already delivered it.
  const session = emptySession();
  session.currentText = 'How many moons does Mars have?';
  const first = repeatCircuit();
  const firstText = runReply(first, session);
  commitTurnToSession(session, first, { text: session.currentText, replyText: firstText });

  session.currentText = 'How many moons does Mars have?';
  const second = repeatCircuit();
  addIntent(second, { kind: 'ask_question' });
  const text = runReply(second, session);
  assert.match(text, /Mars has 2 moons/, `a new question is answered, not refused: ${text}`);
});

test('pref.repeat=allow disables the deny rules (only rotation stays)', () => {
  const prefs = prefsFrom('@pref.repeat agent.pref pref.repeat=allow\n');
  try {
    const session = emptySession();
    session.currentText = 'How many moons does Mars have?';
    const first = repeatCircuit();
    const firstText = runReply(first, session, { prefs: prefs.store });
    commitTurnToSession(session, first, { text: session.currentText, replyText: firstText });

    const second = repeatCircuit();
    const secondText = runReply(second, session, { prefs: prefs.store });
    assert.match(secondText, /Mars has 2 moons/, `repeat=allow keeps the fact: ${secondText}`);
  } finally {
    prefs.cleanup();
  }
});

// ---------------------------------------------------------------------------
// 3. Social intents are answered socially, never with a fact (D4/D9)
// ---------------------------------------------------------------------------

function praiseCircuit() {
  const circuit = new Circuit();
  addQuestion(circuit, 'open_remark');
  addIntent(circuit, { kind: 'praise', scope: 'meta_self' });
  addEntity(circuit, { name: 'assistant' });
  // A dataset fact is on the circuit (a strategy retrieved it): the constraint must drop it.
  addFinding(circuit, {
    entity: 'Pokemon',
    attr: 'open_qa',
    val: 'my son plays it',
    text: "My son's favorite game is Pokemon Go",
    shard: 'practical/dolly/open-qa/0001',
    wire: 'k.prac.dolly_57',
  });
  return circuit;
}

test('a compliment gets an acknowledgement, never a dataset fact', () => {
  const session = emptySession();
  session.currentText = 'you are a good bot';
  const circuit = praiseCircuit();
  const text = runReply(circuit, session);

  assert.ok(text.length > 0);
  assert.doesNotMatch(text, /pokemon|son|game/i, `no fact shard on a praise turn: ${text}`);
  assert.match(text, /thank|kind|appreciat|noted/i, `warm acknowledgement expected: ${text}`);
  assert.ok(circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'social_ack'));
});

test('a repeated compliment rotates the acknowledgement variant instead of repeating it', () => {
  const session = emptySession();
  const replies = [];
  for (let turn = 0; turn < 3; turn += 1) {
    session.currentText = 'you are a good bot';
    const circuit = praiseCircuit();
    const text = runReply(circuit, session);
    commitTurnToSession(session, circuit, { text: session.currentText, replyText: text });
    replies.push(text);
  }
  assert.equal(new Set(replies).size, 3, `every ack is a different variant: ${JSON.stringify(replies)}`);
});

test('critique gets the honest acknowledgement, not a fact', () => {
  const session = emptySession();
  session.currentText = 'you are not that useful, isnt it ?';
  const circuit = new Circuit();
  addQuestion(circuit, 'open_remark');
  addIntent(circuit, { kind: 'critique', scope: 'meta_self' });
  addFinding(circuit, { entity: 'cat', attr: 'purr', text: 'A cat purrs when it is content', shard: 'k.animals/shards/mammals' });

  const text = runReply(circuit, session);
  assert.doesNotMatch(text, /purr/i, `a complaint is not answered with a fact: ${text}`);
  assert.match(text, /missed|push back|fair|don't know|circuits/i, `honest acknowledgement expected: ${text}`);
});

test('an epistemic follow-up confirms the previous grounded finding', () => {
  const session = emptySession();
  session.currentText = 'are you sure?';
  session.history = [{
    userText: 'What is a moon?',
    replyText: 'Moon is the natural satellite of the Earth.',
    entities: ['Moon'],
    facts: [{ entity: 'Moon', attr: 'gloss', text: 'Moon is the natural satellite of the Earth', sourceShard: 'k.space/shards/solar-system' }],
  }];
  const circuit = new Circuit();
  addQuestion(circuit, 'open_remark');
  addIntent(circuit, { kind: 'epistemic_check', scope: 'session_focus' });
  addFinding(circuit, { entity: 'United Arab Emirates', attr: 'area', text: 'It is a unit of surface area', shard: 'practical/dolly/open-qa/0009' });

  const text = runReply(circuit, session);
  assert.match(text, /natural satellite of the Earth/i, `it confirms what it said: ${text}`);
  assert.doesNotMatch(text, /surface area/i, 'never an unrelated fact');
  assert.equal(splitSentences(text).length, 1, `one short confirmation sentence: ${text}`);
});

function splitSentences(text) {
  return String(text || '').split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}

// ---------------------------------------------------------------------------
// 4. Coherence + clarification (D3/D10)
// ---------------------------------------------------------------------------

test('a low-confidence spell-inferred entity cannot anchor an answer', () => {
  const circuit = new Circuit();
  addQuestion(circuit, 'open_remark');
  addIntent(circuit, { kind: 'smalltalk', scope: 'none' });
  addEntity(circuit, { name: 'clash', origin: 'spell_inferred', confidence: '0.4' });
  addFinding(circuit, { entity: 'Moon', attr: 'colour_why', text: 'the Moon shines by reflected sunlight', shard: 'k.space/shards/solar-system' });

  const turn = turnTargets({ circuit, session: emptySession(), text: 'clishee', catalog: emptyCatalog() });
  assert.equal(turn.targets.has('clash'), false, 'a rewritten token below the confidence floor is not a target');
  assert.equal(turn.nothingResolved, true, 'and the turn resolved nothing at all');
});

test('nothing resolved asks a short clarifying question instead of dumping a stale fact', () => {
  const session = emptySession({ focus: ['Moon'], currentText: 'clishee' });
  const circuit = new Circuit();
  addQuestion(circuit, 'open_remark');
  addIntent(circuit, { kind: 'smalltalk', scope: 'none' });
  addFinding(circuit, { entity: 'Moon', attr: 'colour_why', text: 'the Moon shines by reflected sunlight', shard: 'k.space/shards/solar-system' });

  const text = runReply(circuit, session, { catalog: emptyCatalog() });
  assert.doesNotMatch(text, /moon|sunlight/i, `no stale focus fact: ${text}`);
  assert.match(text, /not sure|didn't catch|rephrase|meant/i, `a clarifying question expected: ${text}`);
  assert.match(text, /\?$/, 'the reply is a question');
});

test('a resolved target keeps the answer (the coherence gate is not over-eager)', () => {
  const session = emptySession();
  session.currentText = 'How many moons does Mars have?';
  const circuit = new Circuit();
  addQuestion(circuit, 'ask_prop', 'moons');
  addIntent(circuit, { kind: 'ask_question', args: { 'arg.q_kind': 'ask_prop' } });
  addEntity(circuit, { name: 'Mars' });
  addFinding(circuit, { entity: 'Mars', attr: 'moons', val: '2', text: 'Mars has 2 moons', shard: 'k.space/shards/solar-system' });

  const turn = turnTargets({ circuit, session, text: session.currentText, catalog: null });
  assert.equal(turn.nothingResolved, false);
  const filter = filterFindings({ circuit, constraints: loadDiscourseConstraints(), turn, exemptions: new Set(), session });
  assert.equal(filter.kept.size, circuit.byType('solve.finding').length, 'the on-target finding survives');
  assert.match(runReply(circuit, session), /Mars has 2 moons/);
});

// ---------------------------------------------------------------------------
// 5. The constraint vocabulary itself (data shape the engine reads)
// ---------------------------------------------------------------------------

test('the discourse constraint data declares the vocabulary the engine consumes', () => {
  const rules = loadDiscourseConstraints();
  const byName = new Map(rules.map((r) => [r.name, r]));
  assert.ok(byName.has('social_intents_never_use_findings'), 'social turns never use findings');
  assert.ok(byName.has('require_target_coherence'), 'coherence gate');
  assert.ok(byName.has('no_repeat_entity_attr_val'), 'fact-level anti-repeat');
  assert.ok(byName.has('no_repeat_clause'), 'clause-level anti-repeat');
  assert.ok(byName.has('rotate_pattern'), 'pattern rotation');
  assert.ok(byName.has('clarify_when_nothing_resolved'), 'clarify fallback');
  assert.ok(byName.has('already_covered_when_all_repeated'), 'already-covered fallback');
  assert.ok(byName.has('ack_praise') && byName.has('ack_critique') && byName.has('confirm_last_claim'));

  const social = byName.get('social_intents_never_use_findings');
  assert.deepEqual([...social.whenIntent].sort(), ['command', 'critique', 'epistemic_check', 'praise', 'smalltalk', 'thanks'].sort());
  for (const kind of ['praise', 'thanks', 'critique', 'epistemic_check', 'command']) {
    assert.ok(!social.allowKind.includes(kind), `${kind} is never a finding kind`);
  }
  const repeat = byName.get('no_repeat_entity_attr_val');
  // `computed_answer`: a value derived from the turn (arithmetic, a unit conversion) is re-stated
  // when the user re-asks it, so the anti-repeat clause stands down for it.
  assert.deepEqual([...repeat.unless], ['final_answer', 'reask_reformat', 'computed_answer', 'question_intent']);

  // The preference data behind repeat=never / acknowledgments=warm is in the style file.
  const style = parseSop(readFileSync(p('knowledge/preferences/style.sop'), 'utf8'));
  const pref = style.find((w) => w.type === 'agent.pref' && attrValues(w, 'pref.repeat').length);
  assert.ok(pref, 'style.sop declares pref.repeat');
  assert.equal(attrFirst(pref, 'pref.repeat'), 'never');
  assert.equal(attrFirst(pref, 'pref.clarifications'), 'eager');
  assert.equal(attrFirst(pref, 'pref.digressions'), 'on_topic');
  assert.equal(attrFirst(pref, 'pref.acknowledgments'), 'warm');
});

// ---------------------------------------------------------------------------
// 6. One end-to-end case (live NLU + knowledge build), env-gated
// ---------------------------------------------------------------------------

const LIVE = process.env.S2A_LIVE_QUALITY === '1';

test('live: the owner transcript turns behave (definition, praise x2, epistemic, clarify)', { skip: !LIVE }, async () => {
  const { createSynthesizer } = await import('../src/index.mjs');
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', storage: 'memory', seed: 101 });
  try {
    const s = synth.createSession();
    const moon = await s.turn('what is a moon?');
    assert.match(moon.reply, /satellite/i);
    assert.doesNotMatch(moon.reply, /werewolf|my son/i);

    const praise1 = await s.turn('you are a good bot');
    const praise2 = await s.turn('you are a good bot');
    assert.doesNotMatch(praise1.reply, /pokemon|my son/i);
    assert.notEqual(praise1.reply, praise2.reply, 'the second compliment never repeats the first reply');

    const sure = await s.turn('are you sure?');
    assert.match(sure.reply, /satellite/i, `the confirmation refers to the last grounded fact: ${sure.reply}`);

    const typo = await s.turn('clishee');
    assert.match(typo.reply, /not sure|didn't catch|rephrase/i, `clarify instead of a random fact: ${typo.reply}`);
  } finally {
    await synth.close();
  }
});
