import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { graphRulePrimitive, parseGraphRules } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { parseWireStages } from '../../kernel/src/wire-stages.mjs';
import { createWireSession } from '../../../src/runtime/program.mjs';

const root = '@root wire.stage name=capture root=true entry=exec.graph interface=graph_rewrite rule_world=capture.sop '
  + 'input_schema=input output_schema=intermediate input_type=syntax.clause input_type=turn.input '
  + 'output_type=carry.fixture output_type=carry.companion output_type=carry.marker ';
const finish = '@finish wire.stage name=finish after=capture entry=exec.graph interface=graph_rewrite rule_world=finish.sop '
  + 'input_schema=intermediate output_schema=reply input_type=carry.marker input_type=syntax.clause input_type=cnl.template '
  + 'input_type=turn.context output_type=chat.reply require_output="chat.reply nonempty.text=true"';
const declarations = root + 'carry_type=carry.fixture carry_type=carry.companion\n' + finish;
const capture = `
  @capture.marker graph.rule when="turn.input id=?turn" emit="carry.marker ref.input=?turn"
  @capture.safe graph.rule when="syntax.clause fold.verb=carry"
    emit="carry.companion as=?evidence string.text=payload"
    emit="carry.fixture ref.evidence=?evidence"
  @capture.dangling graph.rule when="syntax.clause fold.verb=dangling"
    when="turn.input id=?turn" emit="carry.fixture ref.evidence=?turn"
  @capture.late graph.rule when="syntax.clause fold.verb=fail"
    emit="carry.fixture"
`;
// SOP graph rewriting selects the fixed test reply. A missing final-stage
// output models a failed turn after an earlier stage already emitted carry.
const realize = `
  @finish.reply graph.rule when="turn.context id=?context"
    when="cnl.template id=?template"
    unless="syntax.clause fold.verb=fail"
    emit="chat.reply string.text=ok result=found ref.source=?context ref.template=?template"
`;
const paths = [
  '../../../knowledge/schema/execution/stage.sop', '../../../knowledge/schema/execution/tools.sop',
  '../../../knowledge/schema/dialogue/realization.sop', '../../../knowledge/schema/planning/plan.sop',
  '../../../../soplang-nlu/schemas/syntax/schema.sop',
].map((path) => fileURLToPath(new URL(path, import.meta.url)));
const directive = (verb, id = 'syntax.fixture') => '@' + id + ' syntax.clause form=imperative verb="' + verb + '"';

function factory(reader = { name: 'fixture', parse: async (verb) => ({ sop: directive(verb) }) }) {
  const validator = new SchemaValidator(paths);
  validator.loadSchemaText(`
    @carry.fixture core.type of=carry.fixture closed=true
    @carry.fixture.evidence core.slot of=carry.fixture key=evidence kind=ref
    @carry.companion core.type of=carry.companion closed=true
    @carry.companion.text core.slot of=carry.companion key=text kind=string
    @carry.marker core.type of=carry.marker closed=true
    @carry.marker.input core.slot of=carry.marker key=input kind=ref type=turn.input required=true
  `);
  const stages = [...parseWireStages(declarations).values()];
  const program = [
    [stages[0], capture, []],
    [stages[1], realize, parseSop('@fixture.template cnl.template status=found pattern="ok"')],
  ].map(([stage, source, defaults]) => ({
    stage, registry: new Map([[stage.entry, graphRulePrimitive(parseGraphRules(source))]]), defaults,
    limits: { maxWaves: 8, maxFirings: 32 }, fingerprint: 'fixture',
  }));
  return () => createWireSession({ reader, program, validator });
}

function context(turn) {
  return attrFirst(turn.circuit.get('turn.context'), 'number');
}

function capturedInput(turn) {
  return parseSop(turn.stages[0].input);
}

function priorFacts(turn) {
  return capturedInput(turn).filter((wire) => wire.type === 'carry.fixture' || wire.type === 'carry.companion');
}

test('the stage loader requires each carry type to be a unique declared output', () => {
  assert.deepEqual([...parseWireStages(declarations).get('capture').carryTypes], ['carry.fixture', 'carry.companion']);
  assert.throws(() => parseWireStages(root + 'carry_type=carry.marker carry_type=carry.marker\n' + finish), /Invalid wire stage/u);
  assert.throws(() => parseWireStages(root + 'carry_type=turn.input\n' + finish), /Invalid wire stage/u);
});

test('only the prior successful frame is exposed, with rebased internal references', async () => {
  const create = factory();
  const session = create();
  const other = create();
  const first = await session.turn('carry', { captureStages: true });
  assert.equal(context(first), '1');
  assert.equal(priorFacts(first).length, 0);
  const previousFact = first.circuit.byType('carry.fixture')[0];
  first.circuit.byType('carry.companion')[0].attrs.text = ['"edited after return"'];
  const second = await session.turn('carry', { captureStages: true });
  assert.equal(context(second), '2');
  const carry = priorFacts(second).find(({ type }) => type === 'carry.fixture');
  const companion = priorFacts(second).find(({ type }) => type === 'carry.companion');
  assert.equal(carry.id, 'carry.1.' + previousFact.id);
  assert.equal(attrFirst(carry, 'evidence'), companion.id);
  assert.equal(attrFirst(companion, 'text'), 'payload');
  assert.equal(second.circuit.byType('carry.fixture').length, 2);
  const secondInput = capturedInput(second);
  assert.equal(secondInput.filter(({ type }) => type === 'carry.marker').length, 0);
  assert.equal(secondInput.filter(({ type }) => type === 'turn.input').length, 1);
  assert.equal(secondInput.filter(({ type }) => type === 'exec.receipt').length, 0);

  const third = await session.turn('clear', { captureStages: true });
  assert.deepEqual(priorFacts(third).map(({ id }) => id.startsWith('carry.2.')), [true, true]);
  const fourth = await session.turn('clear', { captureStages: true });
  assert.equal(context(fourth), '4');
  assert.equal(priorFacts(fourth).length, 0);
  const unrelated = await other.turn('clear', { captureStages: true });
  assert.equal(context(unrelated), '1');
  assert.equal(priorFacts(unrelated).length, 0);
});

test('dangling exports, ID collisions, and later stage failure preserve frame and counter', async () => {
  const session = factory()();
  const first = await session.turn('carry');
  const carriedId = 'carry.1.' + first.circuit.byType('carry.fixture')[0].id;
  await assert.rejects(session.turn('dangling'), /Uncarried reference turn.input/u);
  await assert.rejects(session.turn('fail'), /Missing stage evidence/u);
  await assert.rejects(session.turn('collision', { syntaxSopOverride: directive('clear', carriedId) }), /Duplicate turn input address/u);
  const completed = await session.turn('clear', { captureStages: true });
  assert.equal(context(completed), '2');
  assert.ok(priorFacts(completed).some(({ id }) => id === carriedId));
});

test('concurrent calls queue in invocation order and continue after a rejected turn', async () => {
  let releaseFirst;
  const pending = new Promise((resolve) => { releaseFirst = resolve; });
  const invoked = [];
  const reader = {
    name: 'delayed-fixture',
    async parse(verb) {
      invoked.push(verb);
      if (verb === 'carry') await pending;
      if (verb === 'reject') throw new Error('Reader rejected the turn');
      if (verb === 'unavailable') return { sop: null, status: 'unavailable' };
      return { sop: directive(verb) };
    },
  };
  const session = factory(reader)();
  const first = session.turn('carry');
  const rejected = assert.rejects(session.turn('reject'), /Reader rejected/u);
  const unavailable = session.turn('unavailable', { captureStages: true });
  const next = session.turn('clear', { captureStages: true });
  await Promise.resolve();
  assert.deepEqual(invoked, ['carry']);
  releaseFirst();
  await first;
  await rejected;
  const fallback = await unavailable;
  assert.equal(context(fallback), '2');
  assert.equal(fallback.meta.nluStatus, 'unavailable');
  assert.equal(priorFacts(fallback).length, 2);
  const completed = await next;
  assert.equal(context(completed), '3');
  assert.equal(priorFacts(completed).length, 0);
  assert.deepEqual(invoked, ['carry', 'reject', 'unavailable', 'clear']);
});
