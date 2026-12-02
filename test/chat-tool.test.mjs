import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Circuit } from '../src/core/circuit.mjs';
import { createRng } from '../src/core/rng.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { PreferenceStore } from '../src/knowledge/preferences.mjs';
import { splitSentencesClean } from '../src/nlu/reader.mjs';
import { DiscourseRealizer, oneWordAnswerToken } from '../src/realize/realizer.mjs';
import { createRewriterRegistry } from '../src/rewriters/index.mjs';
import {
  commitTurnToSession,
  opChatReply,
  resolveReplyStyle,
} from '../src/rewriters/transforms.mjs';
import {
  AVAILABLE_STRATEGIES,
  assertOpDeclarations,
  checkOpDeclarations,
  createSynthesizer,
  OPS_FILE,
} from '../src/index.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const PATTERN_FILES = [p('knowledge/rules/discourse/patterns.sop')];
const TABLES_FILE = p('knowledge/rules/decision-table/tables.sop');

function newRealizer() {
  return new DiscourseRealizer(PATTERN_FILES);
}

function addQuestion(circuit, kind) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('tq'), 'turn.question', { kind }, { kind: 'atom' }));
}

function addCue(circuit, { kind = 'intent', value, token = 'cue' }) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('lc'), 'lex.cue', {
    kind,
    value,
    token,
    means: value,
  }, { kind: 'atom', value: 'atom', token: 'string', means: 'atom' }));
}

function addFinding(circuit, { kind, text, entity = 'penguin', attr = null, val = null, verdict = null }) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind,
    entity,
    attr,
    val,
    verdict,
    text,
    source_shard: 'fixture/shards/x',
  }, {
    kind: 'atom',
    entity: 'atom',
    attr: 'atom',
    val: 'string',
    verdict: 'atom',
    text: 'string',
    source_shard: 'string',
  }));
}

function freshSession(extra = {}) {
  return {
    userName: 'Ana',
    focus: ['penguin'],
    said: [{ entity: 'user', key: 'name', val: 'Ana' }],
    deliveredSentences: ['a sentence delivered in an earlier turn'],
    usedOpeners: ['Hi'],
    history: [{ userText: 'earlier turn', replyText: 'earlier reply', entities: [], facts: [] }],
    memory: { likes: ['penguin'], facts: [] },
    ...extra,
  };
}

function runOp(circuit, session, { prefs = null, seed = 11 } = {}) {
  const ctx = { realizer: newRealizer(), session, rng: createRng(seed), catalog: null, prefs };
  return opChatReply({ circuit, ctx, wave: 1 });
}

function blackboardCheck(circuit) {
  const validator = new SchemaValidator([
    p('schemas/w.s2a.blackboard.schema.sop'),
    p('schemas/w.s2a.casual.schema.sop'),
  ]);
  return validator.validate(circuit, { strictUnknownTypes: true });
}

test('chat.reply is pure: writes reply1 with pattern/moves provenance and never mutates the session', () => {
  const session = freshSession();
  const before = structuredClone(session);
  const circuit = new Circuit();
  addQuestion(circuit, 'verify_ability');
  addFinding(circuit, {
    kind: 'class_exception',
    entity: 'penguin',
    attr: 'cannot',
    val: 'fly',
    verdict: 'no',
    text: 'No — even though penguin is a bird, penguin cannot fly',
  });
  addFinding(circuit, {
    kind: 'serendipity',
    entity: 'penguin',
    attr: 'eats',
    val: 'fish',
    text: 'penguin eats fish, krill and squid',
  });

  runOp(circuit, session);

  assert.deepEqual(session, before, 'the op must not touch turn-level session state');
  const reply = circuit.get('reply1');
  assert.ok(reply, 'reply1 wire exists');
  assert.ok(attrFirst(reply, 'text', '').length > 0);

  const moves = circuit.activeByType('discourse.move');
  assert.ok(moves.length >= 1, 'the op planned discourse moves');
  assert.deepEqual(attrValues(reply, 'moves'), moves.map((m) => m.id));
  const pattered = moves.filter((m) => attrFirst(m, 'pattern', ''));
  assert.ok(pattered.length >= 1, 'moves realized from a discourse.pattern carry its id');
  for (const m of pattered) {
    assert.match(attrFirst(m, 'pattern', ''), /^d\./, `pattern provenance on ${m.id} is a discourse.pattern id`);
  }

  const check = blackboardCheck(circuit);
  assert.equal(check.ok, true, JSON.stringify(check.violations));
});

test('commitTurnToSession is idempotent: re-committing a turn replaces instead of double-appending', () => {
  const session = freshSession({ said: [], deliveredSentences: [], history: [] });
  const circuit = new Circuit();
  addFinding(circuit, { kind: 'direct_fact', entity: 'Mars', attr: 'moons', val: '2', text: 'Mars has 2 moons' });
  addFinding(circuit, { kind: 'serendipity', entity: 'Mars', attr: 'group', val: 'rocky', text: 'Mars belongs to the rocky planets' });
  const move = circuit.addWire(circuit.makeWire('dm1', 'discourse.move', {
    order: '1',
    move: 'answer_primary',
    finding: ['$sf1'],
  }, { order: 'atom', move: 'atom', finding: 'ref' }));
  assert.ok(move);

  const first = commitTurnToSession(session, circuit, { text: 'How many moons does Mars have?', replyText: '2 — Mars has 2 moons.' });
  commitTurnToSession(session, circuit, { text: 'How many moons does Mars have?', replyText: '2 — Mars has 2 moons.' });
  commitTurnToSession(session, circuit, { text: 'How many moons does Mars have?', replyText: '2 — Mars has 2 moons.' });

  assert.equal(session.history.length, 1, 'one history entry per turn');
  assert.equal(first.replyText, '2 — Mars has 2 moons.');
  assert.deepEqual(session.said, [{ entity: 'Mars', key: 'moons', val: '2' }]);
  assert.ok(session.deliveredSentences.includes('2 — mars has 2 moons'));
  assert.equal(session.deliveredSentences.filter((s) => s === '2 — mars has 2 moons').length, 1);
});

test('chat.reply honors both input modes: pre-emitted moves are realized, missing moves are planned', () => {
  // Mode B — only findings on the circuit: the op plans the moves itself.
  const planned = new Circuit();
  addQuestion(planned, 'ask_prop');
  addFinding(planned, { kind: 'direct_fact', entity: 'Mars', attr: 'moons', val: '2', text: 'Mars has 2 moons' });
  addFinding(planned, { kind: 'serendipity', entity: 'Mars', attr: 'group', val: 'rocky', text: 'Mars belongs to the rocky planets' });
  runOp(planned, freshSession());
  const plannedMoves = planned.activeByType('discourse.move');
  assert.ok(plannedMoves.length >= 1);
  assert.ok(plannedMoves.some((m) => attrFirst(m, 'pattern', '')), 'at least one planned move carries pattern provenance');
  assert.match(attrFirst(planned.get('reply1'), 'text', ''), /Mars has 2 moons/);

  // Mode A — moves already on the circuit: they are realized exactly, nothing is re-planned.
  const given = new Circuit();
  addFinding(given, { kind: 'direct_fact', entity: 'Mars', attr: 'moons', val: '2', text: 'Mars has 2 moons' });
  addFinding(given, { kind: 'direct_fact', entity: 'Saturn', attr: 'moons', val: '83', text: 'Saturn has 83 moons' });
  const preEmitted = given.addWire(given.makeWire('dm9', 'discourse.move', {
    order: '1',
    move: 'answer_primary',
    finding: ['$sf2'],
  }, { order: 'atom', move: 'atom', finding: 'ref' }));

  runOp(given, freshSession());
  const text = attrFirst(given.get('reply1'), 'text', '');
  assert.match(text, /Saturn has 83 moons/);
  assert.doesNotMatch(text, /Mars has 2 moons/);
  assert.equal(given.activeByType('discourse.move').length, 1, 'no new moves were planned');
  assert.equal(attrFirst(preEmitted, 'pattern'), undefined, 'provenance is only added for planned moves');
});

test('chat.reply consumes agent.pref: max_sentences caps the reply and avoid_dry_lists drops duplicate hooks', () => {
  const dir = mkdtempSync(join(tmpdir(), 's2a-chattool-prefs-'));
  try {
    writeFileSync(join(dir, 'capped.sop'), '@pref.capped agent.pref tone=neutral max_sentences=2 avoid_dry_lists=true\n');
    const prefs = new PreferenceStore({ dir });
    const style = resolveReplyStyle(prefs);
    assert.equal(style.maxSentences, 2);
    assert.equal(style.avoidDryLists, true);

    const circuit = new Circuit();
    addQuestion(circuit, 'ask_prop');
    addFinding(circuit, { kind: 'direct_fact', entity: 'Mars', attr: 'moons', val: '2', text: 'Mars has 2 moons' });
    addFinding(circuit, { kind: 'comparison_shared', entity: 'Mars', attr: 'colour', val: 'red', text: 'Mars and Venus are both rocky worlds' });
    addFinding(circuit, { kind: 'explanation', entity: 'Mars', attr: 'colour_why', val: 'iron', text: 'Mars looks red because iron oxide covers its surface' });
    addFinding(circuit, { kind: 'serendipity', entity: 'Mars', attr: 'moons', val: 'tiny', text: 'Its moons are tiny captured asteroids' });
    addFinding(circuit, { kind: 'serendipity', entity: 'Mars', attr: 'group', val: 'rocky', text: 'Mars belongs to the rocky planets' });

    runOp(circuit, freshSession(), { prefs });
    const text = attrFirst(circuit.get('reply1'), 'text', '');
    assert.ok(splitSentencesClean(text).length <= 2, `capped reply: ${text}`);
    assert.doesNotMatch(text, /captured asteroids/, 'a hook repeating the answered attribute is dropped when avoid_dry_lists');

    // Same fixture with dry lists allowed: the duplicate-attribute hook is the one that survives.
    const loose = new Circuit();
    addQuestion(loose, 'ask_prop');
    addFinding(loose, { kind: 'direct_fact', entity: 'Mars', attr: 'moons', val: '2', text: 'Mars has 2 moons' });
    addFinding(loose, { kind: 'serendipity', entity: 'Mars', attr: 'moons', val: 'tiny', text: 'Its moons are tiny captured asteroids' });
    addFinding(loose, { kind: 'serendipity', entity: 'Mars', attr: 'group', val: 'rocky', text: 'Mars belongs to the rocky planets' });
    runOp(loose, freshSession(), { prefs: null });
    const looseText = attrFirst(loose.get('reply1'), 'text', '');
    assert.match(looseText, /captured asteroids/);
    assert.doesNotMatch(looseText, /rocky planets/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('final-answer discipline: a bound final_answer cue yields a token-first short reply with no follow-up', () => {
  const circuit = new Circuit();
  addQuestion(circuit, 'ask_prop');
  addCue(circuit, { value: 'final_answer', token: 'just the number' });
  addFinding(circuit, { kind: 'direct_fact', entity: 'Mars', attr: 'moons', val: '2', text: 'Mars has 2 moons' });
  addFinding(circuit, { kind: 'serendipity', entity: 'Mars', attr: 'group', val: 'rocky', text: 'Mars belongs to the rocky planets' });

  runOp(circuit, freshSession());
  const text = attrFirst(circuit.get('reply1'), 'text', '');
  assert.equal(splitSentencesClean(text).length, 1, `single sentence: ${text}`);
  assert.equal(splitSentencesClean(text)[0].split(' ')[0], '2', `answer token leads: ${text}`);
  assert.doesNotMatch(text, /rocky planets/, 'no flavour detail under final-answer discipline');
  assert.doesNotMatch(text, /\?/, 'no follow-up question under final-answer discipline');

  // No crisp token on the circuit: honest single sentence, still no question.
  const unknown = new Circuit();
  addQuestion(unknown, 'ask_prop');
  addCue(unknown, { value: 'final_answer', token: 'one word' });
  runOp(unknown, freshSession());
  const unknownText = attrFirst(unknown.get('reply1'), 'text', '');
  assert.equal(splitSentencesClean(unknownText).length, 1, unknownText);
  assert.doesNotMatch(unknownText, /\?/, unknownText);
});

test('number-only requests render the shared grounded value across strategies', async () => {
  const synth = await createSynthesizer({ strategy: 'decision-table', storage: 'memory', seed: 101 });
  try {
    for (const strategyOverride of AVAILABLE_STRATEGIES) {
      const s = synth.createSession();
      const res = await s.turn('How many legs does a spider have? Answer with just the number.', { strategyOverride });
      assert.ok(res.circuit.byType('lex.cue').some((c) => attrFirst(c, 'value') === 'number_only'), strategyOverride);
      assert.equal(res.reply, '8', strategyOverride);
    }
    const session = synth.createSession();
    const math = await session.turn('What is 20% of 250? Only the number.');
    assert.equal(math.reply, '50');
    const units = await session.turn('What is 100 kilometres in miles? Only the number.');
    assert.equal(units.reply, '62.1371');
    const arithmetic = await session.turn('Only the number: what is 25 * 14 + 3?');
    assert.equal(arithmetic.reply, '353');
  } finally {
    await synth.close();
  }
});

test('number-only rendering selects the grounded scalar and drops strategy moves', () => {
  const base = `@tq1 turn.question kind=ask_prop attr=members
@te1 turn.entity name=team known=true
@lc1 lex.cue kind=intent value=number_only token="only the number"
@sf1 solve.finding kind=direct_fact entity=team attr=year val="1982" text="The team formed in 1982"
@dm1 discourse.move move=answer_primary order=1 finding=$sf1`;
  const exact = '@sf2 solve.finding kind=direct_fact entity=team attr=members answer_to=$tq1 val="0" text="The team has no members"';
  const conflicting = '@sf3 solve.finding kind=direct_fact entity=team attr=members answer_to=$tq1 val="12" text="The team has 12 members"';
  const run = (sop) => {
    const circuit = Circuit.fromSop(sop);
    runOp(circuit, freshSession());
    return attrFirst(circuit.get('reply1'), 'text', '');
  };
  assert.equal(run(`${base}\n${exact}`), '0');
  assert.notEqual(run(base), '1982', 'the legacy path never upgrades an unrelated value to a bare scalar');
  assert.match(run(`${base}\n${exact}\n${conflicting}`), /don't have a verified answer/);
});

test('one-word rendering uses the current grounded answer and preserves multiword values', () => {
  const base = `@tq1 turn.question kind=ask_prop attr=capital
@te1 turn.entity name=region known=true
@format constraint.resolved key=pref.answer_format val=one_word mode=enforce
@sf1 solve.finding kind=direct_fact entity=region attr=language val="English" text="The region speaks English"
@dm1 discourse.move move=answer_primary order=1 finding=$sf1`;
  const run = (sop) => {
    const circuit = Circuit.fromSop(sop);
    runOp(circuit, freshSession());
    return attrFirst(circuit.get('reply1'), 'text', '');
  };
  assert.equal(run(`${base}\n@sf2 solve.finding kind=direct_fact entity=region attr=capital answer_to=$tq1 val="Paris" text="Paris is the capital"`), 'Paris');
  assert.notEqual(run(base), 'English');
  const classification = `@tq1 turn.question kind=ask_prop attr=class
@te1 turn.entity name=penguin known=true
@format constraint.resolved key=pref.answer_format val=one_word mode=enforce
@sf1 solve.finding kind=direct_fact entity=penguin attr=class val="bird" text="A penguin is a bird"`;
  assert.equal(run(classification), 'bird');
  assert.match(run(classification.replaceAll('bird', 'flightless bird')), /flightless bird/);
  assert.match(run(classification.replace('key=pref.answer_format val=one_word', 'key=pref.answer_format val=normal')), /A penguin is a bird/);
  const greeting = '@tq1 turn.question kind=greet';
  assert.equal(run(`${greeting}\n@format constraint.resolved key=pref.answer_format val=one_word mode=enforce`), run(greeting));
});

test('a bare word can be a Unicode word, contraction or hyphenated compound', () => {
  const token = (val) => oneWordAnswerToken(addFinding(new Circuit(), { kind: 'direct_fact', val, text: val }));
  for (const value of ['can’t', "can't", 'well-known', 'cafe\u0301', '漢字']) assert.equal(token(value), value);
  for (const value of ['well known', 'Good!', 'She can.', 'example.com', 'word_word', '-word', 'word--word']) {
    assert.equal(token(value), '', value);
  }
});

test('every op referenced by the decision table exists in the registry and in knowledge/tools/ops.sop', () => {
  const registry = createRewriterRegistry();
  const declared = new Set(parseSop(readFileSync(OPS_FILE, 'utf8'))
    .filter((w) => w.type === 'op.decl')
    .map((w) => attrFirst(w, 'name')));

  const wires = parseSop(readFileSync(TABLES_FILE, 'utf8'));
  const referenced = new Set();
  for (const w of wires) {
    if (!w.type.startsWith('dt.')) continue;
    for (const op of [...attrValues(w, 'op'), ...attrValues(w, 'pre_op'), ...attrValues(w, 'post_op')]) {
      referenced.add(op);
    }
  }

  assert.ok(referenced.has('chat.reply'), 'the decision table terminates in the common chat tool');
  for (const op of referenced) {
    assert.ok(typeof registry[op] === 'function', `registry has ${op}`);
    assert.ok(declared.has(op), `knowledge/tools/ops.sop declares ${op}`);
  }
});

test('the op catalog validates against the closed w.s2a.op schema and passes the startup parity check', () => {
  const validator = new SchemaValidator([p('schemas/w.s2a.op.schema.sop')]);
  const res = validator.validate(parseSop(readFileSync(OPS_FILE, 'utf8')), { strictUnknownTypes: true });
  assert.equal(res.ok, true, JSON.stringify(res.violations));

  const registry = createRewriterRegistry();
  const pass = checkOpDeclarations({ registry });
  assert.equal(pass.ok, true, pass.message);
  assert.deepEqual(pass.replyWriters, ['chat.reply']);
  assert.equal(pass.declared.includes('chat.reply'), true);
  assert.equal(pass.declared.includes('discourse.compose_and_realize'), false,
    'the Phase A alias is gone: chat.reply is the one reply op');
  assertOpDeclarations({ registry });

  // Fail case 1: a registry op without a declaration.
  const missingDecl = checkOpDeclarations({ registry: { ...registry, 'test.missing_op': () => ({}) } });
  assert.equal(missingDecl.ok, false);
  assert.equal(
    missingDecl.message,
    'op.decl parity check failed: registry ops without an op.decl in knowledge/tools/ops.sop: test.missing_op',
  );
  assert.throws(() => assertOpDeclarations({ registry: { ...registry, 'test.missing_op': () => ({}) } }),
    /test\.missing_op/);

  // Fail case 2: a declaration without a registry op.
  const dir = mkdtempSync(join(tmpdir(), 's2a-chattool-ops-'));
  try {
    const body = `${readFileSync(OPS_FILE, 'utf8')}\n@op.ghost op.decl name=test.ghost_op phase=solve pure=true summary="not implemented"\n`;
    const opsFile = join(dir, 'ops.sop');
    writeFileSync(opsFile, body);
    const ghost = checkOpDeclarations({ registry, opsFile });
    assert.equal(ghost.ok, false);
    assert.equal(ghost.message, 'op.decl parity check failed: op.decl names without a registry op: test.ghost_op');

    // Fail case 3: a second op claiming the reply wire.
    const doubled = join(dir, 'ops-double.sop');
    writeFileSync(doubled, `${readFileSync(OPS_FILE, 'utf8')}\n@op.lex.bind.reply op.decl name=lex.bind phase=bind pure=true writes=chat.reply summary="second reply writer"\n`);
    const two = checkOpDeclarations({ registry, opsFile: doubled });
    assert.equal(two.ok, false);
    assert.equal(two.message, 'op.decl parity check failed: expected exactly one op declaring writes=chat.reply, found 2 (chat.reply, lex.bind)');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
