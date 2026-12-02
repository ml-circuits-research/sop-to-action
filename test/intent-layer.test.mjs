import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { applyStatePrefIntents, effectivePrefs, PreferenceStore } from '../src/knowledge/preferences.mjs';
import { createRewriterRegistry } from '../src/rewriters/index.mjs';
import {
  loadIntentPatterns,
  matchIntentPatterns,
  opInterpretIntent,
} from '../src/rewriters/intent.mjs';
import { opPlanResolveConstraints } from '../src/rewriters/planner.mjs';
import { checkOpDeclarations, createSynthesizer, OPS_FILE } from '../src/index.mjs';
import {
  checkIntentExpectation,
  parseIntentCase,
  parseIntentExpectation,
  readIntents,
} from '../eval/intent/run-intent-eval.mjs';

const KINDS = [
  'state_rule', 'state_pref', 'add_knowledge', 'ask_question',
  'instruct', 'correct', 'greet', 'smalltalk',
  'praise', 'thanks', 'critique', 'epistemic_check', 'command',
  // request kinds: the turn hands the system a payload and the answer is an artifact
  'proofread', 'summarize', 'rewrite', 'outline', 'extract',
  // the request shape the op catalog has no capability for (docs/design/m8-plan-first.md): its
  // pattern exists, its goal map exists, and what answers it is the derived `plan.gap`
  'translate',
  // conversational request kinds: answer what is understood (creative, introspection, ranking,
  // comparison, an explicit topic switch)
  'creative', 'introspect', 'superlative', 'compare', 'switch_topic',
  'ask_capabilities', 'random_fact', 'recall_request',
  // the assistant answering about its own state ("who do you miss?")
  'self_report',
  'search',
];

// --- hand-built circuit fixtures (no NLU, no synthesizer) ---------------------

function addCue(circuit, { kind = 'intent', value, token = value, means = value }) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('lc'), 'lex.cue', {
    kind,
    value,
    token,
    means,
  }, { kind: 'atom', value: 'atom', token: 'string', means: 'atom' }));
}

function addClause(circuit, form) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('sc'), 'syntax.clause', { form }, { form: 'atom' }));
}

function runIntentOp(circuit, { text = '', session = {} } = {}) {
  return opInterpretIntent({
    circuit,
    ctx: { text, session },
    wave: 0,
    patterns: loadIntentPatterns(),
  });
}

function intentKinds(circuit) {
  return circuit.byType('turn.intent').map((w) => attrFirst(w, 'kind'));
}

// =============================================================================
// Golden-format parser (the eval file format is a contract; keep it round-trippable)
// =============================================================================

test('intent golden format parses to utterances + expectations and scores structurally', () => {
  const md = [
    '# preferences — how the agent should answer',
    '',
    'Case: preferences',
    '## Utterances',
    '1: Please keep your answers short from now on.',
    '2: Keep it brief.',
    '## Expected',
    '- 1: state_pref arg.pref=max_sentences arg.val=2',
    '- 2: state_pref arg.pref=max_sentences',
  ].join('\n');
  const parsed = parseIntentCase(md, { file: 'preferences.md' });
  assert.equal(parsed.caseId, 'preferences');
  assert.equal(parsed.title, 'preferences — how the agent should answer');
  assert.deepEqual(parsed.utterances.map((u) => u.text), [
    'Please keep your answers short from now on.',
    'Keep it brief.',
  ]);
  assert.equal(parsed.expected.size, 2);
  assert.deepEqual(parsed.expected.get(1), [{ kind: 'state_pref', args: { 'arg.pref': 'max_sentences', 'arg.val': '2' } }]);

  // multi-intent line: comma-separated blocks, each with its own args
  assert.deepEqual(parseIntentExpectation('ask_question arg.q_kind=why, instruct arg.style=word_only'), [
    { kind: 'ask_question', args: { 'arg.q_kind': 'why' } },
    { kind: 'instruct', args: { 'arg.style': 'word_only' } },
  ]);

  // subset semantics on the emitted wire's own args
  const emitted = [
    { kind: 'state_pref', args: { 'arg.pref': 'max_sentences', 'arg.val': '2' } },
    { kind: 'smalltalk', args: {} },
  ];
  assert.equal(checkIntentExpectation(parsed.expected.get(1), emitted).ok, true);
  assert.equal(checkIntentExpectation(parsed.expected.get(1), [{ kind: 'state_pref', args: { 'arg.pref': 'max_sentences', 'arg.val': '6' } }]).ok, false);
  assert.equal(checkIntentExpectation(parsed.expected.get(2), [{ kind: 'state_pref', args: { 'arg.pref': 'max_sentences' } }]).ok, true);

  // `none` tolerates smalltalk only, and an unexpected kind always fails
  assert.equal(checkIntentExpectation([], []).ok, true);
  assert.equal(checkIntentExpectation([], [{ kind: 'smalltalk', args: {} }]).ok, true);
  assert.equal(checkIntentExpectation([], [{ kind: 'greet', args: {} }]).ok, false);
  assert.equal(checkIntentExpectation(parsed.expected.get(1), [
    { kind: 'state_pref', args: { 'arg.pref': 'max_sentences', 'arg.val': '2' } },
    { kind: 'ask_question', args: {} },
  ]).ok, false);
  assert.equal(checkIntentExpectation([{ kind: 'instruct', args: {} }], []).ok, false);
});

// =============================================================================
// Pattern data: schema-validated, closed vocabulary
// =============================================================================

test('knowledge/rules/intent/patterns.sop loads, validates, and only emits the closed kind vocabulary', () => {
  const patterns = loadIntentPatterns();
  assert.ok(patterns.length >= 25, `expected the full pattern data, got ${patterns.length}`);
  for (const pattern of patterns) {
    assert.ok(KINDS.includes(pattern.kind), `pattern ${pattern.name} has unknown kind ${pattern.kind}`);
  }
  const kinds = new Set(patterns.map((p) => p.kind));
  for (const kind of KINDS) assert.ok(kinds.has(kind), `no pattern emits ${kind}`);
  const fallback = patterns.filter((p) => p.fallback);
  assert.equal(fallback.length, 1, 'exactly one fallback (smalltalk) pattern');
  assert.equal(fallback[0].kind, 'smalltalk');
});

test('loadIntentPatterns fails loudly on a pattern kind outside the closed schema', () => {
  const dir = mkdtempSync(join(tmpdir(), 'intent-patterns-'));
  try {
    const bad = join(dir, 'bad.sop');
    writeFileSync(bad, '@ip.bad intent.pattern name=bad kind=nonsense when.cue=greet\n');
    assert.throws(() => loadIntentPatterns({ filePath: bad }), /Invalid intent\.pattern data/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// =============================================================================
// The op: generic pattern matching, no per-kind logic
// =============================================================================

test('interpret.intent derives the right kind from cue data alone (no NLU)', () => {
  const circuit = new Circuit();
  addCue(circuit, { value: 'pref_brevity', token: 'keep your answers short' });
  addCue(circuit, { value: 'pref_from_now', token: 'from now on' });
  runIntentOp(circuit, { text: 'Please keep your answers short from now on.' });

  const intents = circuit.byType('turn.intent');
  assert.equal(intents.length, 1, 'the two preference patterns dedupe to one wire');
  const wire = intents[0];
  assert.equal(attrFirst(wire, 'kind'), 'state_pref');
  assert.equal(attrFirst(wire, 'arg.pref'), 'max_sentences');
  assert.equal(attrFirst(wire, 'arg.val'), '2');
  assert.ok(['lc1', 'lc2'].includes(attrFirst(wire, 'source')), 'source points at one of the trigger cue wires');
});

test('interpret.intent re-derives intents it previously emitted instead of accumulating them', () => {
  const circuit = new Circuit();
  addCue(circuit, { value: 'greet', token: 'hello' });
  runIntentOp(circuit);
  assert.deepEqual(intentKinds(circuit), ['greet']);
  runIntentOp(circuit);
  assert.deepEqual(intentKinds(circuit), ['greet']);
});

test('a turn with no matching pattern gets the smalltalk fallback; a real question does not', () => {
  const quiet = new Circuit();
  addClause(quiet, 'declarative');
  runIntentOp(quiet);
  assert.deepEqual(intentKinds(quiet), ['smalltalk']);

  const asking = new Circuit();
  addClause(asking, 'interrogative');
  runIntentOp(asking);
  assert.deepEqual(intentKinds(asking), ['ask_question']);
});

test('matchIntentPatterns exposes the winners with priority order and resolved targets', () => {
  const circuit = new Circuit();
  addCue(circuit, { value: 'final_answer', token: 'answer with just the number' });
  addCue(circuit, { value: 'why', token: 'why' });
  addClause(circuit, 'interrogative');
  const winners = matchIntentPatterns({
    circuit,
    ctx: { text: 'Why is the sky blue? Answer with just the number.' },
    patterns: loadIntentPatterns(),
  });
  assert.deepEqual(winners.map((w) => w.pattern.kind), ['instruct', 'ask_question']);
});

test('format declarations resolve by scope and speech order while preserving other preferences', () => {
  const session = { prefs: { 'pref.answer_format': 'number_only', 'pref.followups': 'false' } };
  const circuit = new Circuit();
  for (const [value, token] of [
    ['one_word', 'in one word'], ['number_only', 'just the number'], ['answer_normal', 'answer normally'],
    ['pref_from_now', 'from now on'], ['pref_this_turn', 'for this question'],
    ['pref_this_turn', 'just this once'],
  ]) addCue(circuit, { value, token });
  runIntentOp(circuit, {
    session,
    text: 'From now on answer with just the number. From now on answer in one word. For this question, answer normally: Can penguins fly?',
  });

  opPlanResolveConstraints({ circuit, ctx: { session }, wave: 0 });
  const current = effectivePrefs(null, session, circuit);
  assert.equal(current.get('pref.answer_format'), 'normal');
  assert.equal(current.constraint('pref.answer_format').sourceLayer, 'request');
  assert.equal(current.getBool('pref.followups'), false);
  applyStatePrefIntents(session, circuit);
  assert.deepEqual(session.prefs, { 'pref.answer_format': 'one_word', 'pref.followups': 'false' });

  runIntentOp(circuit, { text: 'From now on answer normally.', session });
  opPlanResolveConstraints({ circuit, ctx: { session }, wave: 0 });
  assert.equal(effectivePrefs(null, session, circuit).get('pref.answer_format'), 'normal');
  applyStatePrefIntents(session, circuit);
  assert.deepEqual(session.prefs, { 'pref.answer_format': 'normal', 'pref.followups': 'false' });

  runIntentOp(circuit, {
    session,
    text: 'From now on, answer in one word, but just this once answer normally: Can penguins fly?',
  });
  opPlanResolveConstraints({ circuit, ctx: { session }, wave: 0 });
  const contrasted = effectivePrefs(null, session, circuit);
  assert.equal(contrasted.get('pref.answer_format'), 'normal');
  assert.equal(contrasted.constraint('pref.answer_format').sourceLayer, 'request');
  applyStatePrefIntents(session, circuit);
  assert.deepEqual(session.prefs, { 'pref.answer_format': 'one_word', 'pref.followups': 'false' });
});

test('a temporary brevity instruction uses the request layer and expires', () => {
  const session = { prefs: { max_sentences: '6' } };
  const circuit = new Circuit();
  addCue(circuit, { value: 'pref_this_turn', token: 'for this reply' });
  addCue(circuit, { value: 'pref_brevity', token: 'keep it brief' });
  runIntentOp(circuit, { text: 'For this reply only, keep it brief.', session });
  opPlanResolveConstraints({ circuit, ctx: { session }, wave: 0 });
  assert.equal(effectivePrefs(null, session, circuit).getNumber('max_sentences'), 2);
  assert.deepEqual(applyStatePrefIntents(session, circuit), []);
  assert.equal(effectivePrefs(null, session).getNumber('max_sentences'), 6);
});

test('explicitly allowing follow-ups replaces an earlier opt-out and retains other keys', () => {
  const session = { prefs: { 'pref.followups': 'false', max_sentences: '2' } };
  const circuit = new Circuit();
  addCue(circuit, { value: 'pref_allow_followups', token: 'follow-up questions are welcome' });
  addCue(circuit, { value: 'pref_this_turn', token: 'for this reply' });

  runIntentOp(circuit, { text: 'For this reply, follow-up questions are welcome.', session });
  opPlanResolveConstraints({ circuit, ctx: { session }, wave: 0 });
  assert.equal(effectivePrefs(null, session, circuit).getBool('pref.followups'), true);
  assert.deepEqual(applyStatePrefIntents(session, circuit), []);
  assert.equal(effectivePrefs(null, session).getBool('pref.followups'), false);

  runIntentOp(circuit, { text: 'Follow-up questions are welcome.', session });
  assert.deepEqual(applyStatePrefIntents(session, circuit), ['pref.followups']);
  assert.deepEqual(session.prefs, { 'pref.followups': 'true', max_sentences: '2' });
});

test('quoted phrases, explicit text payloads and broad final-answer cues do not set formats', () => {
  for (const text of [
    'What does “from now on answer in one word” mean?',
    'Proofread this: From now on answer in one word.',
    'Just say the answer in two words.',
  ]) {
    const circuit = new Circuit();
    for (const [value, token] of [
      ['request_proofread', 'proofread this'], ['pref_from_now', 'from now on'],
      ['one_word', 'in one word'], ['final_answer', 'just say'],
    ]) addCue(circuit, { value, token });
    runIntentOp(circuit, { text });
    assert.ok(circuit.byType('turn.intent').every((wire) => !attrFirst(wire, 'arg.pref')), text);
  }
});

// =============================================================================
// Session preferences: the consumer side of state_pref
// =============================================================================

test('applyStatePrefIntents merges state_pref payloads into session.prefs (later turns win)', () => {
  const circuit = new Circuit();
  circuit.addWire(circuit.makeWire(circuit.nextId('ti'), 'turn.intent', {
    kind: 'state_pref',
    'arg.pref': 'max_sentences',
    'arg.val': '2',
  }, { kind: 'atom', 'arg.pref': 'atom', 'arg.val': 'number' }));
  const session = {};

  assert.deepEqual(applyStatePrefIntents(session, circuit), ['max_sentences']);
  assert.deepEqual(session.prefs, { max_sentences: '2' });

  // re-applying the same payload changes nothing
  assert.deepEqual(applyStatePrefIntents(session, circuit), []);

  const later = new Circuit();
  later.addWire(later.makeWire(later.nextId('ti'), 'turn.intent', {
    kind: 'state_pref',
    'arg.pref': 'max_sentences',
    'arg.val': '6',
  }, { kind: 'atom', 'arg.pref': 'atom', 'arg.val': 'number' }));
  assert.deepEqual(applyStatePrefIntents(session, later), ['max_sentences']);
  assert.deepEqual(session.prefs, { max_sentences: '6' });

  // a non state_pref intent never touches preferences
  const other = new Circuit();
  other.addWire(other.makeWire(other.nextId('ti'), 'turn.intent', { kind: 'greet' }, { kind: 'atom' }));
  assert.deepEqual(applyStatePrefIntents(session, other), []);
  assert.deepEqual(session.prefs, { max_sentences: '6' });
});

test('effectivePrefs: session overrides global, global fills the rest, types stay honest', () => {
  const global = new PreferenceStore({ dir: join(import.meta.dirname, '..', 'knowledge', 'preferences') });
  assert.equal(global.getNumber('max_sentences'), 4);

  const merged = effectivePrefs(global, { prefs: { max_sentences: 2 } });
  assert.equal(merged.getNumber('max_sentences'), 2, 'session value wins over the global 4');
  assert.equal(merged.get('tone'), 'curious_and_warm', 'untouched keys fall through to the global store');

  const plain = effectivePrefs(global, null);
  assert.equal(plain.getNumber('max_sentences'), 4);

  const bools = effectivePrefs(global, { prefs: { 'pref.followups': false } });
  assert.equal(bools.getBool('pref.followups', true), false);
  assert.equal(merged.getNumber('missing_key', 9), 9);

  const snapshot = merged.all();
  assert.equal(String(snapshot.max_sentences[0]), '2');
  assert.deepEqual(snapshot.tone, ['curious_and_warm']);
});

// =============================================================================
// Catalog parity: the op is declared like every other registry op
// =============================================================================

test('op.decl catalog parity holds with interpret.intent declared', () => {
  const check = checkOpDeclarations({ registry: createRewriterRegistry(), opsFile: OPS_FILE });
  assert.equal(check.ok, true, check.message);
  assert.ok(check.declared.includes('interpret.intent'));
  assert.deepEqual(check.missingDeclarations, []);
  assert.deepEqual(check.missingOps, []);
});

// =============================================================================
// End to end: the real pipeline carries the wires (golden subset, no LLM)
// =============================================================================

const E2E_CASES = `
# end-to-end intent wiring
Case: e2e
## Utterances
1: Please keep your answers short from now on.
2: Remember that I take the bus whenever it rains.
3: My name is Eliza and I love lighthouses.
4: What is a lighthouse?
5: No, I meant the bird crane.
6: Hello there
7: Answer with just the number.
8: Can penguins fly? Answer with one word.
9: The sun is hot.
10: Thanks!
## Expected
- 1: state_pref arg.pref=max_sentences arg.val=2
- 2: state_rule
- 3: add_knowledge
- 4: ask_question arg.q_kind=ask_def
- 5: correct
- 6: greet
- 7: instruct arg.style=word_only
- 8: ask_question, instruct arg.style=word_only
- 9: none
- 10: thanks
`;

test('the live pipeline emits every intent kind on the turn.intent wires, and honors stated prefs', async () => {
  const parsed = parseIntentCase(E2E_CASES);
  assert.equal(parsed.utterances.length, 10);
  const synth = await createSynthesizer({ strategy: 'decision-table', storage: 'memory', seed: 101 });
  try {
    for (const u of parsed.utterances) {
      const session = synth.createSession();
      const res = await session.turn(u.text);
      const intents = readIntents(res.circuit);
      const { ok, note } = checkIntentExpectation(parsed.expected.get(u.n), intents);
      assert.equal(ok, true, `turn ${u.n} "${u.text}": ${note} (emitted ${JSON.stringify(intents)})`);
    }

    // One session, two turns: the stated preference lands in session.prefs and feeds ctx.prefs.
    const session = synth.createSession();
    await session.turn('Please keep your answers short from now on.');
    assert.deepEqual(session.session.prefs, { max_sentences: '2' });
    const reply = await session.turn('What is a lighthouse?');
    assert.ok(reply.reply.length > 0);
    assert.ok(attrValues(reply.circuit.byType('turn.question')[0], 'kind').length >= 1);
  } finally {
    await synth.close();
  }
});
