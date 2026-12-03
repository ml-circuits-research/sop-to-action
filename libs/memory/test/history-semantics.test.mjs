import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadLegacyStageCase } from '../../evaluation/legacy-fixture.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { parseWireStages } from '../../kernel/src/wire-stages.mjs';
import { openKnowledgeStore } from '../../knowledge/src/store.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { historyTurnInput, parseHistoryPolicy } from '../src/history-input.mjs';
import { openConversationHistory } from '../src/history.mjs';
import { sessionFrame } from '../src/session-frame.mjs';

const stageName = 'syntax_to_semantics';
const { validator, strategies, program: [{ stage, registry, limits, defaults }] } = compileWireProgram(null, stageName);
const knowledge = new URL('../../../knowledge/', import.meta.url);
const readKnowledge = file => readFileSync(new URL(file, knowledge), 'utf8');
const stages = parseWireStages(readKnowledge('stages/program.sop'));
const carryTypes = new Set([...stages.values()].flatMap(declaration => [...declaration.carryTypes]));
const policy = parseHistoryPolicy(readKnowledge('preferences/defaults/session-history.sop'), validator, carryTypes);
const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
const requests = Object.fromEntries([
  ['possessive', 'possessive-role-persists'],
  ['competing', 'prior-mention-competes-with-previous-turn-topic'],
].map(([key, name]) => {
  const fixture = loadLegacyStageCase(stageName + '/semantic-reference/' + name);
  const request = parseSop(fixture.input).filter(wire => wire.type !== 'session.focus' && wire.type !== 'turn.context');
  return [key, request];
}));

function openHistory(t, storage) {
  let path;
  if (storage === 'sqlite') {
    const directory = mkdtempSync(join(tmpdir(), 'history-semantics-'));
    path = join(directory, 'frames.sqlite');
    t.after(() => rmSync(directory, { recursive: true, force: true }));
  }
  return () => {
    const history = openConversationHistory({ storage, path });
    t.after(() => history.close());
    return history;
  };
}

function append(history, sessionId, turn, source = '') {
  const exports = new Map(parseSop(source).map(wire => [wire.id, wire]));
  return history.append(sessionId, turn, sessionFrame(exports, turn, validator));
}

function focus(turn, entity, id = 'focus') {
  return '@' + id + ' session.focus kind=description relation=description entity=' + JSON.stringify(entity)
    + ' turn=' + turn + ' result_id="verified"';
}

function run(history, sessionId, request = 'possessive') {
  const { number, wires: carried } = historyTurnInput({ history, sessionId, policy, carryTypes, validator });
  const context = new Circuit().makeWire('turn.context', 'turn.context', { number });
  const input = mergeWireDefaults([...requests[request], context, ...carried], defaults);
  const result = strategies.execute({ input, stage, registry, options: { ...limits, schemas } });
  assert.equal(result.status, 'quiescent');
  return { number, carried, result };
}

function only(wires, type) {
  const matches = wires.filter(wire => wire.type === type);
  assert.equal(matches.length, 1, type);
  return matches[0];
}

function assertWitness({ number, carried, result }, sourceTurn, member) {
  const witness = result.wires.find(wire => wire.type === 'ground.session_member_available'
    && attrFirst(wire, 'member') === member);
  assert.ok(witness, 'missing availability witness for ' + member);
  assert.equal(attrFirst(witness, 'source_turn'), String(sourceTurn));
  assert.equal(attrFirst(witness, 'current_turn'), String(number));

  if (sourceTurn === number - 1) {
    assert.equal(carried.some(wire => wire.type === 'session.history_view'), false);
    assert.equal(attrFirst(witness, 'view'), undefined);
    return;
  }
  const view = only(carried, 'session.history_view');
  assert.equal(attrFirst(view, 'source_turn'), String(sourceTurn));
  assert.equal(attrFirst(view, 'current_turn'), String(number));
  assert.deepEqual(attrValues(view, 'input'), carried.filter(wire => wire !== view).map(wire => wire.id));
  assert.equal(attrFirst(witness, 'view'), view.id);
}

function assertBound(observation, sourceTurn, entity, member) {
  assertWitness(observation, sourceTurn, member);
  const { outputs } = observation.result;
  const candidate = only(outputs, 'sem.reference_candidate');
  const reference = only(outputs, 'sem.reference');
  const state = only(outputs, 'sem.resolution_state');
  assert.equal(attrFirst(candidate, 'entity'), entity);
  assert.equal(attrFirst(candidate, 'evidence'), member);
  assert.equal(attrFirst(candidate, 'origin'), 'previous_description');
  assert.equal(attrFirst(reference, 'focus'), member);
  assert.equal(attrFirst(reference, 'candidate'), candidate.id);
  assert.equal(attrFirst(reference, 'entity'), entity);
  assert.equal(attrFirst(reference, 'context'), 'turn.context');
  assert.equal(attrFirst(state, 'status'), 'bound');
  assert.deepEqual(attrValues(state, 'candidate'), [candidate.id]);
  assert.equal(attrFirst(state, 'reference'), reference.id);
}

function assertUnbound({ carried, result }) {
  assert.deepEqual(carried, []);
  assert.equal(result.wires.some(wire => wire.type === 'ground.session_member_available'), false);
  assert.equal(result.outputs.some(wire => ['sem.reference_candidate', 'sem.reference'].includes(wire.type)), false);
  const state = only(result.outputs, 'sem.resolution_state');
  assert.equal(attrFirst(state, 'status'), 'no_candidate');
  assert.deepEqual(attrValues(state, 'candidate'), []);
  assert.equal(attrFirst(state, 'reference'), undefined);
}

for (const storage of ['memory', 'sqlite']) {
  test(storage + ' admits an adjacent focus and retains its exact evidence through neutral turns', t => {
    const open = openHistory(t, storage);
    let history = open();
    const saved = append(history, 'alpha', 1, focus(1, 'Portugal')
      + '\n@companion session.artifact kind=description text="A country in Europe." turn=1 reply_id="reply" evidence_id="verified"');
    const member = 'carry.1.focus';
    assert.equal(saved.wires[0].id, member);
    const adjacent = run(history, 'alpha');
    assert.equal(adjacent.number, 2);
    assert.deepEqual(adjacent.carried, saved.wires);
    assertBound(adjacent, 1, 'Portugal', member);
    assertWitness(adjacent, 1, 'carry.1.companion');

    append(history, 'alpha', 2);
    append(history, 'alpha', 3);
    append(history, 'beta', 1, focus(1, 'Canada'));
    append(history, 'beta', 2);
    if (storage === 'sqlite') {
      history.close();
      history = open();
    }
    assert.deepEqual(history.latest('alpha'), { turn: 3, wires: [] });
    assert.deepEqual(history.latestOfType('alpha', 'session.focus'), saved);
    const retained = run(history, 'alpha');
    assert.equal(retained.number, 4);
    assert.deepEqual(retained.carried.filter(wire => wire.type !== 'session.history_view'), saved.wires);
    assertBound(retained, 1, 'Portugal', member);
    assertWitness(retained, 1, 'carry.1.companion');
    assertBound(run(history, 'beta'), 1, 'Canada', member);
    const isolated = run(history, 'unrelated');
    assert.equal(isolated.number, 1);
    assertUnbound(isolated);
  });

  test(storage + ' admits only the newest focus after the latest boundary', t => {
    const history = openHistory(t, storage)();
    const boundary = turn => '@boundary session.history_boundary turn=' + turn + ' source_id="topic"';
    append(history, 'alpha', 1, focus(1, 'Portugal'));
    append(history, 'alpha', 2, boundary(2));
    assertUnbound(run(history, 'alpha'));
    append(history, 'alpha', 3, focus(3, 'Canada'));
    append(history, 'alpha', 4, boundary(4));
    append(history, 'alpha', 5);
    assert.equal(history.latestOfType('alpha', 'session.history_boundary').turn, 4);
    assert.equal(history.latestOfType('alpha', 'session.focus').turn, 3);
    assertUnbound(run(history, 'alpha'));

    append(history, 'alpha', 6, focus(6, 'Japan'));
    append(history, 'alpha', 7, focus(7, 'Kenya'));
    append(history, 'alpha', 8);
    const latest = run(history, 'alpha');
    assert.equal(latest.number, 9);
    assert.deepEqual(latest.carried.filter(wire => wire.type === 'session.focus').map(wire => wire.id), ['carry.7.focus']);
    assertBound(latest, 7, 'Kenya', 'carry.7.focus');
  });

  test(storage + ' carries a historical candidate without resolving competition with a current mention', t => {
    const history = openHistory(t, storage)();
    append(history, 'alpha', 1, focus(1, 'Portugal'));
    append(history, 'alpha', 2);
    const observation = run(history, 'alpha', 'competing');
    assertWitness(observation, 1, 'carry.1.focus');
    const { outputs } = observation.result;
    const candidates = outputs.filter(wire => wire.type === 'sem.reference_candidate');
    assert.deepEqual(candidates.map(wire => [
      attrFirst(wire, 'origin'), attrFirst(wire, 'entity'), attrFirst(wire, 'antecedent_span'),
    ]).sort(), [
      ['previous_description', 'Portugal', undefined],
      ['prior_mention', 'The crate', 'first.head'],
    ]);
    const historical = candidates.find(wire => attrFirst(wire, 'origin') === 'previous_description');
    assert.equal(attrFirst(historical, 'evidence'), 'carry.1.focus');
    const state = only(outputs, 'sem.resolution_state');
    assert.equal(attrFirst(state, 'status'), 'ambiguous');
    assert.deepEqual(attrValues(state, 'candidate').sort(), candidates.map(wire => wire.id).sort());
    assert.equal(attrFirst(state, 'reference'), undefined);
    assert.equal(outputs.some(wire => wire.type === 'sem.reference'), false);
  });
}

const browserPack = new URL('data/browser.sqlite', knowledge);
function indexedFocus() {
  const store = openKnowledgeStore({ path: browserPack });
  try {
    const [record] = store.lookup('Portugal', { relation: 'description', source: 'simplewiki' });
    assert.ok(record);
    assert.deepEqual(['label', 'source', 'source_id'].map(key => attrFirst(record, key)),
      ['Portugal', 'simplewiki', 'https://simple.wikipedia.org/wiki/Portugal']);

    function execute(name, supplied) {
      const program = compileWireProgram(store, name);
      const [entry] = program.program;
      const schemas = new Map([[entry.stage.inputSchema, program.validator], [entry.stage.outputSchema, program.validator]]);
      const execution = program.strategies.execute({
        input: mergeWireDefaults(supplied, entry.defaults), stage: entry.stage,
        registry: entry.registry, options: { ...entry.limits, schemas },
      });
      assert.equal(execution.status, 'quiescent');
      return execution.outputs;
    }

    const query = parseSop(`
      @turn.context turn.context number=1
      @describe syntax.clause form=imperative verb="describe"
      @goal plan.goal source=$describe relation=description label="Portugal"
      @method plan.method operation=lookup limit=2
      @step plan.step goal=$goal method=$method relation=description operation=lookup label="Portugal" limit=2
    `);
    const lookup = execute('tool_execution', [...query, ...parseSop('@lookup tool.lookup input=$step')]);
    const result = only(lookup, 'tool.result');
    assert.equal(attrFirst(result, 'status'), 'found');
    assert.deepEqual(attrValues(result, 'evidence'), [record.id]);
    assert.deepEqual(only(lookup, 'kb.record'), record);
    const namedFocus = only(execute('result_to_reply', [...query, ...lookup]), 'session.focus');
    assert.equal(attrFirst(namedFocus, 'entity'), attrFirst(record, 'label'));
    assert.equal(attrFirst(namedFocus, 'result_id'), result.id);

    return { namedFocus, recordId: record.id, resultId: result.id };
  } finally {
    store.close();
  }
}

test('SQLite history binds a focus earned from a read-only indexed knowledge record', {
  skip: !existsSync(browserPack) && 'Optional browser knowledge pack is unavailable',
}, t => {
  const { namedFocus, recordId, resultId } = indexedFocus();
  const open = openHistory(t, 'sqlite');
  const history = open();
  const saved = history.append('alpha', 1, sessionFrame(new Map([[namedFocus.id, namedFocus]]), 1, validator));
  append(history, 'alpha', 2);
  history.close();

  const retained = run(open(), 'alpha');
  const member = only(saved.wires, 'session.focus');
  assert.deepEqual(only(retained.carried, 'session.focus'), member);
  assertBound(retained, 1, 'Portugal', member.id);
  t.diagnostic('indexed evidence ' + recordId + ' -> ' + resultId + ' -> ' + member.id);
});
