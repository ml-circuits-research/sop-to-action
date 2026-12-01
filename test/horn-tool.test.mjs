import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Circuit } from '../src/core/circuit.mjs';
import { createRng } from '../src/core/rng.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { KnowledgeCatalog } from '../src/knowledge/catalog.mjs';
import { PreferenceStore } from '../src/knowledge/preferences.mjs';
import { createNluReader, splitSentencesClean } from '../src/nlu/reader.mjs';
import { DiscourseRealizer } from '../src/realize/realizer.mjs';
import { opHornClosure, opHornGoalRegression } from '../src/rewriters/capabilities.mjs';
import { createRewriterRegistry } from '../src/rewriters/index.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { HornRegressionStrategy } from '../src/strategies/horn-regression.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const PATTERN_FILES = [p('knowledge/rules/discourse/patterns.sop')];

function addFinding(circuit, { kind, text, entity = null, other = null, attr = null, val = null }) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind,
    entity: entity || undefined,
    other: other || undefined,
    attr: attr || undefined,
    val: val || undefined,
    text,
    source_shard: 'fixture/shards/x',
  }, {
    kind: 'atom', entity: 'atom', other: 'atom', attr: 'atom', val: 'string', text: 'string', source_shard: 'string',
  }));
}

test('horn.goal_regression turns the obligations a turn implies into plan wires (data, no text)', () => {
  const circuit = new Circuit();
  addFinding(circuit, { kind: 'remembered', entity: 'user', attr: 'likes', val: 'penguin', text: 'user likes penguin' });
  addFinding(circuit, { kind: 'unknown_entity', entity: 'zorgblat', text: 'zorgblat is not in the catalog' });
  addFinding(circuit, { kind: 'direct_fact', entity: 'penguin', attr: 'cannot', val: 'fly', text: 'penguin cannot fly' });

  const res = opHornGoalRegression({ circuit, ctx: {}, wave: 4, args: { mode: 'verify_ability' } });

  assert.deepEqual(res.obligations, ['ack_claim', 'declare_unknown', 'deliver_direct_answer']);
  assert.deepEqual(res.tags, ['UNKNOWN', 'DIRECT']);
  assert.deepEqual(res.forbidden, ['no_ungrounded_speculation', 'no_filler_when_unknown']);

  const steps = circuit.byType('plan.step');
  assert.deepEqual(steps.map((s) => attrFirst(s, 'cap')),
    ['horn.ack_claim', 'horn.declare_unknown', 'horn.deliver_direct_answer']);
  assert.deepEqual(steps.map((s) => attrFirst(s, 'status')), ['done', 'done', 'done']);
  assert.deepEqual(steps.map((s) => attrFirst(s, 'order')), ['1', '2', '3']);
  assert.ok(steps.every((s) => attrFirst(s, 'cap').startsWith('horn.')), 'the step cap is the op that discharged it');

  const goal = circuit.byType('plan.goal')[0];
  assert.equal(attrFirst(goal, 'mode'), 'verify_ability');
  assert.deepEqual(attrValues(goal, 'steps'), steps.map((s) => s.id));
});

test('horn.goal_regression declares the open-discussion anchor only on a turn with nothing to answer', () => {
  const silent = new Circuit();
  addFinding(silent, { kind: 'serendipity', entity: 'penguin', text: 'penguin eats fish' });
  const empty = opHornGoalRegression({ circuit: silent, ctx: {}, wave: 4, args: { mode: 'open_remark' } });
  assert.deepEqual(empty.obligations, ['anchor_open_discussion']);

  const answered = new Circuit();
  addFinding(answered, { kind: 'direct_fact', entity: 'penguin', text: 'penguin cannot fly' });
  addFinding(answered, { kind: 'entailed_link', entity: 'penguin', attr: 'biological_exception', val: 'penguin is a bird yet cannot fly', text: 'penguin is a bird yet cannot fly' });
  const res = opHornGoalRegression({ circuit: answered, ctx: {}, wave: 4, args: { mode: 'verify_ability' } });
  assert.deepEqual(res.obligations, ['deliver_direct_answer', 'emit_verified_entailment']);
  assert.deepEqual(res.tags, ['DIRECT', 'ENTAILED']);
});

test('horn.closure publishes only the turn-relevant entailments and never re-delivers one', async () => {
  const catalog = new KnowledgeCatalog({ storage: 'memory' });
  try {
    const turnCircuit = () => {
      const circuit = new Circuit();
      circuit.addWire(circuit.makeWire(circuit.nextId('te'), 'turn.entity', {
        name: 'penguin', known: 'true',
      }, { name: 'atom', known: 'atom' }));
      return circuit;
    };

    const first = turnCircuit();
    const res = opHornClosure({ circuit: first, ctx: { catalog, session: {} }, wave: 4, args: { turnOnly: true } });
    const published = first.byType('solve.finding').filter((f) => attrFirst(f, 'kind') === 'entailed_link');
    assert.ok(published.length >= 1, res.summary);
    for (const f of published) {
      const touchesTurn = [attrFirst(f, 'entity', ''), attrFirst(f, 'other', '')]
        .some((name) => String(name).toLowerCase() === 'penguin');
      assert.ok(touchesTurn, `an entailed link about another entity must not be published: ${attrFirst(f, 'text')}`);
    }

    // The same derivation is not published twice once the session delivered it.
    const delivered = published[0];
    const second = turnCircuit();
    const session = { said: [{ entity: attrFirst(delivered, 'entity'), key: 'horn', val: attrFirst(delivered, 'val') }] };
    opHornClosure({ circuit: second, ctx: { catalog, session }, wave: 4, args: { turnOnly: true, skipSaid: true } });
    const again = second.byType('solve.finding')
      .filter((f) => attrFirst(f, 'kind') === 'entailed_link' && attrFirst(f, 'val') === attrFirst(delivered, 'val'));
    assert.deepEqual(again, [], 'a delivered entailment is not re-emitted');
  } finally {
    catalog.close();
  }
});

test('horn-regression answers through the common chat tool: data wires + discourse.pattern text', async () => {
  const synth = await createSynthesizer({ strategy: 'horn-regression', storage: 'memory', seed: 101 });
  try {
    const s = synth.createSession();
    const res = await s.turn('Can penguins fly?');

    assert.equal(res.strategy, 'horn-regression');
    const replyWire = res.circuit.get('reply1');
    assert.ok(replyWire, 'the reply wire exists');
    assert.equal(res.circuit.meta.get('reply1')?.viaOp, 'chat.reply', 'the reply came from the one common chat tool');

    const moves = res.circuit.activeByType('discourse.move');
    assert.ok(moves.length >= 1, 'the strategy planned discourse moves');
    assert.deepEqual(attrValues(replyWire, 'moves'), moves.map((m) => m.id));
    assert.ok(moves.some((m) => attrFirst(m, 'move') === 'answer_primary'), JSON.stringify(moves.map((m) => m.attrs)));

    // The obligations live in plan wires, and the components are named after the ops that ran.
    const caps = res.circuit.byType('plan.step').map((step) => attrFirst(step, 'cap'));
    assert.ok(caps.length >= 1, 'Goal Regression wrote its steps');
    assert.ok(caps.every((cap) => cap.startsWith('horn.')), JSON.stringify(caps));
    assert.equal(res.meta.obligations.length, caps.length);
    assert.equal(typeof res.meta.allProofsValid, 'boolean');

    // No strategy-internal log voice survives: no English template is left in JS to emit it.
    assert.doesNotMatch(res.reply, /Verified link \(|Open-world check:|epistemic status:|Open-world record is empty/);
    assert.match(res.reply, /cannot fly/i);
  } finally {
    await synth.close();
  }
});

test('the horn strategy honors the shared agent.pref style through chat.reply (max_sentences)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 's2a-horn-prefs-'));
  const catalog = new KnowledgeCatalog({ storage: 'memory' });
  const reader = await createNluReader({ strategy: 'spacy' });
  try {
    writeFileSync(join(dir, 'one-line.sop'), '@pref.one agent.pref tone=neutral max_sentences=1\n');
    const prefs = new PreferenceStore({ dir });
    const text = 'Can penguins fly?';
    const nlu = await reader.parse(text);
    const session = {
      userName: null, focus: [], said: [], deliveredSentences: [], usedOpeners: [], history: [],
      memory: { likes: [], facts: [] },
    };
    const ctx = {
      text,
      catalog,
      prefs,
      session,
      rng: createRng(101),
      realizer: new DiscourseRealizer(PATTERN_FILES),
      rewriters: createRewriterRegistry(),
    };

    const res = await new HornRegressionStrategy().run(Circuit.fromSop(nlu.sop, { viaOp: 'soplang-nlu', wave: 0 }), ctx);
    const reply = attrFirst(res.circuit.get('reply1'), 'text', '');
    assert.ok(reply.length > 0, 'the common realizer produced text');
    assert.ok(splitSentencesClean(reply).length <= 1, `max_sentences=1 was honored: ${reply}`);
  } finally {
    await reader.close();
    catalog.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
