import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Circuit } from '../src/core/circuit.mjs';
import { createRng } from '../src/core/rng.mjs';
import { attrFirst, attrValues, parseSop, writeVal } from '../src/core/sop.mjs';
import { splitSentencesClean } from '../src/nlu/reader.mjs';
import { DiscourseRealizer } from '../src/realize/realizer.mjs';
import { createRewriterRegistry } from '../src/rewriters/index.mjs';
import { LEGACY_STRATEGIES, createSynthesizer } from '../src/index.mjs';
import { commitTurnToSession, opChatReply } from '../src/rewriters/transforms.mjs';
import {
  ARTIFACT_KINDS,
  TEXT_RULE_TYPES,
  compileTextData,
  opTextExtract,
  opTextOutline,
  loadTextData,
  proofreadText,
  rewriteRegister,
} from '../src/rewriters/text-tools.mjs';

/**
 * P2 — the request-type text tools (proofread / summarize / rewrite / outline / extract) as
 * data-driven ops, plus the artifact realization they end with. No NLU boot: every fixture is a
 * hand-built circuit (the ops are pure and read wires + ctx.text).
 */

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const rewriters = createRewriterRegistry();
const realizer = new DiscourseRealizer([p('knowledge/rules/discourse/patterns.sop')]);
const data = loadTextData();

function addIntent(circuit, kind, args = {}) {
  const shapes = { kind: 'atom' };
  for (const key of Object.keys(args)) shapes[key] = 'atom';
  return circuit.addWire(circuit.makeWire(circuit.nextId('ti'), 'turn.intent', { kind, ...args }, shapes));
}

function addResolved(circuit, key, val, mode = 'enforce') {
  return circuit.addWire(circuit.makeWire(circuit.nextId('cr'), 'constraint.resolved', {
    key, val, mode, source_layer: 'request',
  }, { key: 'atom', val: 'atom', mode: 'atom', source_layer: 'atom' }));
}

function addCue(circuit, value, token = 'request') {
  return circuit.addWire(circuit.makeWire(circuit.nextId('lc'), 'lex.cue', {
    kind: 'intent', value, token, means: value,
  }, { kind: 'atom', value: 'atom', token: 'string', means: 'atom' }));
}

const freshSession = () => ({ history: [], said: [], focus: [] });

/** Run the tool chain of one request turn, then the one reply op. */
async function runTurn({
  kind, text, caps, resolved = [], session = freshSession(), seed = 101, intentArgs = {},
}) {
  const circuit = new Circuit();
  const intent = addIntent(circuit, kind, intentArgs);
  for (const [key, val] of resolved) addResolved(circuit, key, val);
  const ctx = {
    text, session, rng: createRng(seed), realizer, rewriters, prefs: null, catalog: null,
  };
  for (const cap of caps) await rewriters[cap]({ circuit, ctx, wave: 1, args: {} });
  await opChatReply({ circuit, ctx, wave: 2 });
  const reply = circuit.get('reply1');
  return { circuit, ctx, session, text, intent, reply: attrFirst(reply, 'text', '') };
}

const findingsOf = (circuit, kind) => circuit.byType('solve.finding')
  .filter((f) => attrFirst(f, 'kind') === kind);

const contentTokens = (text) => String(text ?? '').toLowerCase()
  .split(' ')
  .map((w) => w.replace(/[^a-z0-9']/g, ''))
  .filter(Boolean);

const MOON = 'The Moon is the only natural satellite of Earth. '
  + 'It orbits at an average distance of 384400 kilometres. '
  + 'Its surface is covered with craters and dark plains. '
  + 'The Moon has almost no atmosphere. '
  + 'Tides on Earth are driven mainly by the Moon';

// =============================================================================
// 1. Data inventory (every correction is justifiable by its rule id)
// =============================================================================

test('a verified text-rule snapshot supplies lexical forms, layout, and empty-result wording', () => {
  const source = parseSop(readFileSync(p('knowledge/rules/plan/text-corrections.sop'), 'utf8'))
    .filter((wire) => TEXT_RULE_TYPES.has(wire.type));
  const withSlots = (wire, slots) => ({ ...wire, attrs: { ...wire.attrs, ...slots } });
  const changes = new Map([
    ['pr.lowercase_i', { from: ['ii'], to: ['Q'] }],
    ['pr.article_aan', { form: ['lo', 'lox'], starts_with: ['y'], except: [] }],
    ['ex.numbers', { empty: [writeVal('No observation exists for {type}.', 'string')] }],
    ['layout.default', { abbreviation: [writeVal('capt.', 'string')], number_template: [writeVal('[{index}] {item}', 'string')] }],
  ]);
  const snapshot = compileTextData(source.map((wire) => changes.has(wire.id) ? withSlots(wire, changes.get(wire.id)) : wire));
  assert.equal(proofreadText('ii saw lo yellow markers', snapshot).text, 'Q saw lox yellow markers.');
  assert.equal(proofreadText('i saw a animal', snapshot).text, 'I saw a animal.');

  const runBound = (input, operation, args) => {
    const circuit = new Circuit();
    circuit.addWire(circuit.makeWire('payload', 'text.artifact', { text: input }, { text: 'string' }));
    const stepWire = circuit.makeWire('step', 'plan.step', { inputs: 'payload' }, { inputs: 'ref' });
    operation({ circuit, ctx: {}, wave: 1, stepWire, args, textData: snapshot });
    return circuit.byType('solve.finding').map((wire) => attrFirst(wire, 'text')).join('\n');
  };
  assert.equal(runBound('The tank is empty.', opTextExtract, { extract: 'numbers' }), 'No observation exists for numbers.');
  assert.equal(runBound('Capt. Nova arrived. The gate opened.', opTextOutline, { format: 'numbered' }),
    '[1] Capt. Nova arrived.\n[2] The gate opened.');

  assert.throws(() => compileTextData(source.map((wire) => wire.id === 'ex.numbers'
    ? withSlots(wire, { undeclared: ['bad'] }) : wire)), /Invalid text-tool rule snapshot/);
});

test('the correction/rewrite/extract rule data is valid, unique and generic', () => {
  const ids = data.corrections.map((r) => r.rule);
  assert.equal(new Set(ids).size, ids.length, 'correction rule ids are unique');
  assert.ok(ids.length >= 15 && ids.length <= 25, `expected 15-25 generic correction rules, got ${ids.length}`);
  for (const rule of data.corrections) {
    assert.ok(['spell', 'grammar', 'style'].includes(rule.stage), `${rule.rule} has a known stage`);
  }
  for (const stage of ['spell', 'grammar', 'style']) {
    assert.ok(data.corrections.some((r) => r.stage === stage), `stage ${stage} has rules`);
  }
  assert.ok(data.rewrites.length >= 10, 'both registers are populated');
  assert.ok(data.rewrites.some((w) => w.register === 'formal'));
  assert.ok(data.rewrites.some((w) => w.register === 'casual'));
  assert.ok(data.extractTypes.some((t) => t.name === 'dates'));
  assert.ok(data.requestCues.has('request_proofread'), 'the request headers are data too');
});

// =============================================================================
// 2. proofread
// =============================================================================

test('proofread corrects per rule ids and the reply is ONLY the artifact (verbatim discipline)', async () => {
  const input = 'i has a cat . the the cat sat on the mat';
  const { reply, circuit } = await runTurn({
    kind: 'proofread',
    text: `Proofread this: ${input}`,
    caps: ['text.proofread'],
    resolved: [['output_discipline', 'verbatim_artifact']],
  });

  const artifact = findingsOf(circuit, 'proofread_result');
  assert.equal(artifact.length, 1, 'one artifact finding');
  assert.equal(attrFirst(artifact[0], 'text'), 'I has a cat. The cat sat on the mat.');
  assert.equal(reply, 'I has a cat. The cat sat on the mat.', 'no wrapper, no greeting, no follow-up');

  // Every edit is recorded on a trace wire whose attr IS the data rule id.
  const edits = findingsOf(circuit, 'proofread_edit');
  const rules = edits.map((e) => attrFirst(e, 'attr'));
  for (const expected of ['space_before_punct', 'lowercase_i', 'doubled_word', 'sentence_capital', 'sentence_period']) {
    assert.ok(rules.includes(expected), `rule ${expected} fired and is recorded (got ${rules.join(',')})`);
  }
  assert.ok(attrFirst(artifact[0], 'source_wire', '').startsWith('rule:'), 'the artifact names its rules');

  // Every applied rule exists in the data: nothing is corrected by an unnamed heuristic.
  const known = new Set(data.corrections.map((r) => r.rule));
  for (const r of rules) assert.ok(known.has(r), `${r} is a data rule`);

  // Exactly one move, and it is emit_artifact.
  const moves = circuit.byType('discourse.move');
  assert.equal(moves.length, 1);
  assert.equal(attrFirst(moves[0], 'move'), 'emit_artifact');
});

test('proofread keeps capitalization and the pronoun i, and is a no-op on clean text', async () => {
  const { text } = proofreadText('The the cat is a animal. i am here', data);
  assert.equal(text, 'The cat is an animal. I am here.');
  const clean = proofreadText('This sentence is already fine.', data);
  assert.equal(clean.text, 'This sentence is already fine.');
});

// =============================================================================
// 3. summarize (extractive: salience-ranked, source order kept)
// =============================================================================

test('summarize keeps the top 2 sentences in source order and compresses below 0.65', async () => {
  const { reply, circuit } = await runTurn({
    kind: 'summarize',
    text: `Summarize this in 2 sentences: ${MOON}`,
    caps: ['text.summarize'],
    resolved: [['output_discipline', 'verbatim_artifact'], ['max_sentences', '2']],
  });

  const kept = splitSentencesClean(reply);
  assert.equal(kept.length, 2, `two sentences, got ${JSON.stringify(reply)}`);

  // Source order: the kept sentences appear in the payload in the same relative order.
  const payloadSentences = splitSentencesClean(MOON);
  const positions = kept.map((s) => payloadSentences.findIndex((x) => x.trim() === s.trim()));
  assert.ok(positions.every((i) => i >= 0), 'every kept sentence comes from the payload');
  assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'order preserved');

  const ratio = contentTokens(reply).length / contentTokens(MOON).length;
  assert.ok(ratio < 0.65, `compression ratio ${ratio.toFixed(2)} < 0.65`);

  // No invention: every content token of the reply is a payload token (grounded_ratio 1.0).
  const payloadTokens = new Set(contentTokens(MOON));
  const invented = contentTokens(reply).filter((t) => !payloadTokens.has(t));
  assert.deepEqual(invented, [], 'grounded_ratio = 1.0 (no token outside the payload)');

  const artifact = findingsOf(circuit, 'summary_result')[0];
  assert.ok(attrFirst(artifact, 'val').split(',').length === 2, 'the artifact records its sentence refs');
});

test('summarize preserves the source layout: bullets stay bullets', async () => {
  const bullets = '- The Moon orbits Earth\n- The Moon has no atmosphere\n- Tides are driven by the Moon\n- Craters cover the surface\n- Distance is 384400 km';
  const { reply } = await runTurn({
    kind: 'summarize',
    text: `Summarize this in 2 sentences: ${bullets}`,
    caps: ['text.summarize'],
    resolved: [['output_discipline', 'verbatim_artifact'], ['max_sentences', '2']],
  });
  const lines = reply.split('\n');
  assert.equal(lines.length, 2, `two lines, got ${JSON.stringify(reply)}`);
  for (const line of lines) assert.ok(line.startsWith('- '), `bullet kept: ${line}`);
});

// =============================================================================
// 4. rewrite (template-driven register only)
// =============================================================================

test('rewrite formalizes through the data patterns and records them', async () => {
  const { reply, circuit } = await runTurn({
    kind: 'rewrite',
    text: "Rewrite this formally: Don't worry, it's fine.",
    caps: ['text.rewrite'],
    intentArgs: { 'arg.register': 'formal' },
  });
  assert.equal(reply, 'Do not worry, it is fine.');
  const artifact = findingsOf(circuit, 'rewrite_result')[0];
  assert.equal(attrFirst(artifact, 'attr'), 'formal');
  const applied = attrValues(artifact, 'source_wire')[0] || attrFirst(artifact, 'source_wire', '');
  assert.match(String(applied), /formal_dont/);
  assert.match(String(applied), /formal_its/);
  assert.deepEqual(findingsOf(circuit, 'rewrite_change').map((f) => attrFirst(f, 'attr')).sort(),
    ['formal_dont', 'formal_its']);
});

test('rewrite casualize is the inverse direction (no free generation)', () => {
  const { text, applied } = rewriteRegister('I do not think it is bad.', data, 'casual');
  assert.equal(text, "I don't think it's bad.");
  assert.deepEqual(applied.map((a) => a.name), ['casual_do_not', 'casual_it_is']);
});

// =============================================================================
// 5. outline / extract (layout preserved)
// =============================================================================

test('outline numbers the payload sentences and keeps the newlines', async () => {
  const { reply } = await runTurn({
    kind: 'outline',
    text: 'Outline this: Mars is cold and dry. It has two moons. The dust storms are global.',
    caps: ['text.outline'],
    resolved: [['preserve_layout', 'true']],
  });
  assert.equal(reply, '1. Mars is cold and dry.\n2. It has two moons.\n3. The dust storms are global.');
});

test('extract keeps only the payload sentences that carry the requested evidence', async () => {
  const payload = 'The launch was in March 2021. Nothing much happened afterwards. We met Ana in May.';
  const { reply, circuit } = await runTurn({
    kind: 'extract',
    text: `Extract the dates: ${payload}`,
    caps: ['text.extract'],
    resolved: [['preserve_layout', 'true']],
    intentArgs: { 'arg.extract': 'dates' },
  });
  assert.equal(reply, 'The launch was in March 2021.\nWe met Ana in May.');
  assert.equal(findingsOf(circuit, 'extracted_item').length, 2);
});

test('an empty extraction is reported again when requested and cannot replace the last reusable artifact', async () => {
  const session = freshSession();
  const first = await runTurn({
    kind: 'extract', text: 'Extract the numbers: We need 12 seats.', caps: ['text.extract'],
    intentArgs: { 'arg.extract': 'numbers' }, session,
  });
  commitTurnToSession(session, first.circuit, { text: first.text });
  for (const text of ['Extract the numbers: We need more seats.', 'Extract the numbers: The doors are open.']) {
    const result = await runTurn({ kind: 'extract', text, caps: ['text.extract'], intentArgs: { 'arg.extract': 'numbers' }, session });
    assert.equal(result.reply, 'No numbers found in the supplied text.');
    assert.equal(findingsOf(result.circuit, 'extracted_item').length, 0);
    const [empty] = findingsOf(result.circuit, 'extraction_empty');
    assert.equal(attrFirst(empty, 'val'), '0');
    assert.equal(attrFirst(empty, 'attr'), 'numbers');
    commitTurnToSession(session, result.circuit, { text });
    assert.equal(session.lastArtifact.text, 'We need 12 seats.');
    assert.equal(session.history.at(-1).facts.length, 0);
  }
  const missing = await runTurn({
    kind: 'extract', text: 'Extract the numbers:', caps: ['text.extract'],
    intentArgs: { 'arg.extract': 'numbers' }, session,
  });
  assert.equal(findingsOf(missing.circuit, 'extraction_empty').length, 0);
  assert.equal(findingsOf(missing.circuit, 'extracted_item').length, 0);
});

test('strategies answer an empty extraction without unrelated facts', async () => {
  const synth = await createSynthesizer({ nluReader: {} });
  const syntaxSopOverride = '@c1 syntax.clause form=imperative verb="Extract" complement=$n1\n@n1 syntax.nominal dependent="the" head="dates"';
  try {
    for (const strategyOverride of LEGACY_STRATEGIES) {
      const result = await synth.createSession().turn('Extract the dates: The workshop starts after lunch.', { syntaxSopOverride, strategyOverride });
      assert.equal(result.reply, 'No dates found in the supplied text.', strategyOverride);
      assert.equal(findingsOf(result.circuit, 'extraction_empty').length, 1, strategyOverride);
    }
  } finally {
    await synth.close();
  }
});

// =============================================================================
// 6. follow-up: the previous artifact is the payload
// =============================================================================

test('a follow-up resolves the last artifact and rewrites it', async () => {
  const payload = "I don't like the rain. It's cold outside. We can't go to the park today.";
  const first = await runTurn({
    kind: 'summarize',
    text: `Summarize this in 2 sentences: ${payload}`,
    caps: ['text.summarize'],
    resolved: [['output_discipline', 'verbatim_artifact'], ['max_sentences', '2']],
  });
  assert.ok(first.reply);

  commitTurnToSession(first.session, first.circuit, { text: first.text, replyText: first.reply });
  assert.equal(first.session.lastArtifact.text, first.reply, 'the artifact is remembered');

  const followUp = await runTurn({
    kind: 'rewrite',
    text: 'Now make it formal',
    caps: ['text.rewrite'],
    intentArgs: { 'arg.register': 'formal' },
    session: first.session,
  });
  assert.ok(followUp.reply.length > 0);
  assert.notEqual(followUp.reply, first.reply, 'the follow-up rewrote the remembered artifact');
  assert.ok(!followUp.reply.includes("don't"), 'the contraction was formalized');
  assert.ok(!followUp.reply.includes("'"), `no contractions left: ${followUp.reply}`);
});

test('the session commit keeps artifacts out of the KB triples but remembers the last one', async () => {
  const turn = await runTurn({
    kind: 'outline',
    text: 'Outline this: One. Two.',
    caps: ['text.outline'],
    resolved: [['preserve_layout', 'true']],
  });
  const session = freshSession();
  commitTurnToSession(session, turn.circuit, { text: turn.text, replyText: turn.reply });
  assert.deepEqual(session.said, [], 'no entity|attr|val triple came from a line marker');
  assert.equal(session.lastArtifact.kind, 'outline_result');
  assert.equal(session.lastArtifact.text, '1. One.\n2. Two.');
  assert.equal(session.history.at(-1).lastArtifact.text, session.lastArtifact.text);
  for (const f of turn.circuit.byType('solve.finding')) {
    if (ARTIFACT_KINDS.has(attrFirst(f, 'kind'))) {
      assert.equal(session.history.at(-1).facts.some((x) => x.text === attrFirst(f, 'text')), false);
    }
  }
});

// =============================================================================
// 7. determinism
// =============================================================================

test('the same input produces byte-identical output twice', async () => {
  const run = () => runTurn({
    kind: 'summarize',
    text: `Summarize this in 2 sentences: ${MOON}`,
    caps: ['text.summarize'],
    resolved: [['output_discipline', 'verbatim_artifact'], ['max_sentences', '2']],
    seed: 101,
  });
  const a = await run();
  const b = await run();
  assert.equal(a.reply, b.reply);
  assert.deepEqual(
    findingsOf(a.circuit, 'summary_result').map((f) => attrFirst(f, 'text')),
    findingsOf(b.circuit, 'summary_result').map((f) => attrFirst(f, 'text')),
  );
});

// =============================================================================
// 8. one env-gated end-to-end turn with the real NLU (opt-in: SOP_E2E=1)
// =============================================================================

test('e2e: a real "Proofread this:" turn answers with the artifact only', { skip: process.env.SOP_E2E !== '1' }, async () => {
  const { createSynthesizer } = await import('../src/index.mjs');
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', seed: 101 });
  try {
    const session = synth.createSession({ sessionSeed: 101 });
    const res = await session.turn('Proofread this: i has two cats and they dont like the rain');
    assert.equal(res.reply, "I has two cats and they don't like the rain.");
  } finally {
    await synth.close();
  }
});
