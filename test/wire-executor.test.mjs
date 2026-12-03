import assert from 'node:assert/strict';
import test from 'node:test';
import { graphRulePrimitive, parseGraphRules, replayGraphFirings, runGraphProgram } from '../src/core/graph-rules.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrFirst, formatSop, parseSop, writeVal } from '../src/core/sop.mjs';
import { executeWaves, replayWaves, WaveConflict } from '../src/core/wave-executor.mjs';
import { executeWireStage, parseWireStages } from '../src/core/wire-stages.mjs';

test('shared rules reconstruct independent proof addresses in successive interpreter stages', () => {
  const stages = [...parseWireStages(`
@one wire.stage name=first root=true entry=exec.graph interface=graph_rewrite rule_world=shared.sop input_schema=raw output_schema=proof input_type=seed.value internal_type=proof.local output_type=proof.export
@two wire.stage name=second after=first entry=exec.graph interface=graph_rewrite rule_world=shared.sop input_schema=proof output_schema=proof input_type=seed.value input_type=proof.export internal_type=proof.local output_type=proof.export
`).values()];
  const rules = parseGraphRules(`
@local graph.rule when="seed.value id=?seed" emit="proof.local as=?local ref.source=?seed" emit="proof.export ref.proof=?local"
`);
  const registry = new Map([['exec.graph', graphRulePrimitive(rules)]]);
  const initial = parseSop('@seed seed.value');
  const first = executeWireStage(initial, stages[0], registry);
  const second = executeWireStage(first.wires, stages[1], registry);
  const proofs = second.wires.filter(wire => wire.type === 'proof.local');
  assert.equal(first.outputs.length, 1);
  assert.equal(second.outputs.length, 1);
  assert.equal(proofs.length, 2);
  assert.notEqual(proofs[0].id, proofs[1].id);
  assert.equal(attrFirst(first.outputs[0], 'proof'), proofs[0].id);
  assert.equal(attrFirst(second.outputs[0], 'proof'), proofs[1].id);
  assert.deepEqual(replayWaves(second.initial, second.waves), second.wires);
  assert.deepEqual(executeWireStage(initial, stages[0], registry).wires, first.wires);
});

test('A typed graph program matches and answers by bindings without the chat strategies', () => {
  const graph = parseGraphRules(`
@read graph.rule stage=1 when="syntax.clause id=?source subject=?subject" when="syntax.nominal id=?subject head=?item" emit="proof.query as=?query ref.source=?source item=?item" emit="proof.plan ref.input=?query"
@prove graph.rule stage=2 when="proof.plan input=?query" when="proof.query id=?query item=?item" when="catalog.fact item=?item result=?result" consume=?query emit="proof.answer text=?result"
`);
  const input = parseSop(`
@question syntax.clause subject=$item
@item syntax.nominal head=aphids
@fact catalog.fact item=aphids result="Sap feeders."
`);
  const result = runGraphProgram(input, graph);
  assert.deepEqual(result, runGraphProgram(input, graph));
  assert.deepEqual(replayGraphFirings(input, result.firings), result.wires);
  assert.equal(attrFirst(result.wires.find((wire) => wire.type === 'proof.answer'), 'text'), 'Sap feeders.');
  const query = result.firings[0].produced.find((wire) => wire.type === 'proof.query');
  assert.equal(attrFirst(result.firings[0].produced.find((wire) => wire.type === 'proof.plan'), 'input'), query.id);
  assert.deepEqual(result.firings[1].consumed, [query.id]);

  const wired = parseSop('@match exec.match input=$question input=$item input=$fact');
  const executed = executeWaves([...input, ...wired], new Map([['exec.match', graphRulePrimitive(graph)]]));
  assert.equal(executed.status, 'quiescent');
  assert.deepEqual(executed.waves[0].firings[0].evidence, result.firings);
  assert.deepEqual(replayWaves([...input, ...wired], executed.waves), executed.wires);
});

test('Wave scheduling is topological, snapshot-isolated, conflict-checked and replayable', () => {
  const input = parseSop(`
@source data.atom value=one
@downstream exec.copy input=$result output=$final
@writer exec.copy input=$source output=$result
@sibling exec.observe input=$source
`);
  const registry = new Map([
    ['exec.copy', { execute: ([source], node) => ({ add: [{
      id: attrFirst(node, 'output'), type: 'data.atom',
      attrs: { value: [writeVal(attrFirst(source, 'value'))] },
    }] }) }],
    ['exec.observe', { execute: ([source]) => {
      assert.equal(attrFirst(source, 'value'), 'one');
      return {};
    } }],
  ]);
  const result = executeWaves(input, registry);
  assert.equal(result.status, 'quiescent');
  assert.deepEqual(result.waves.map((wave) => wave.firings.map((firing) => firing.id)),
    [['sibling', 'writer'], ['downstream']]);
  assert.deepEqual(replayWaves(input, result.waves), result.wires);
  assert.equal(attrFirst(result.wires.find((wire) => wire.id === 'final'), 'value'), 'one');
  const conflict = parseSop('@other exec.copy input=$source output=$result');
  assert.throws(() => executeWaves([...input, ...conflict], registry), (error) =>
    error instanceof WaveConflict && error.wire === 'result' && error.writers.join(',') === 'other,writer');

  const blindWriter = { execute: () => ({ rewrite: [{ id: 'source', type: 'data.atom', attrs: { value: ['two'] } }] }) };
  registry.set('exec.rewrite', blindWriter);
  const rewriting = executeWaves([...input, ...parseSop('@rewrite exec.rewrite input=$source')], registry);
  assert.equal(attrFirst(rewriting.wires.find((wire) => wire.id === 'source'), 'value'), 'two');
  assert.equal(attrFirst(rewriting.wires.find((wire) => wire.id === 'final'), 'value'), 'one');
  assert.throws(() => executeWaves([...input, ...parseSop('@a exec.rewrite input=$source\n@b exec.rewrite input=$source')], registry),
    /Conflicting next-wave writes/);
  assert.throws(() => executeWaves([...input, ...parseSop('@a exec.rewrite')], registry),
    /Undeclared rewrite target/);

  const reserved = parseSop('@slot data.atom value=old\n@a exec.copy input=$slot output=$final\n@z exec.fill output=$slot');
  registry.set('exec.fill', { execute: () => ({
    rewrite: [{ id: 'slot', type: 'data.atom', attrs: { value: ['new'] } }],
  }) });
  const filled = executeWaves(reserved, registry);
  assert.equal(attrFirst(filled.wires.find((wire) => wire.id === 'final'), 'value'), 'new');
  const premature = [{ number: 1, firings: filled.waves.flatMap((wave) => wave.firings) }];
  assert.throws(() => replayWaves(reserved, premature), /Unfinished firing dependency slot/);
});

test('Unresolved inputs, dependency cycles, execution bounds and quiescence are distinct', () => {
  const registry = new Map([['exec.noop', { execute: () => ({}) }]]);
  const cycle = executeWaves(parseSop('@a exec.noop input=$b\n@b exec.noop input=$a'), registry);
  assert.equal(cycle.status, 'cycle');
  assert.deepEqual(cycle.diagnostics.cycles, [['a', 'b', 'a']]);
  const unknown = executeWaves(parseSop('@a exec.noop input=$missing'), registry);
  assert.equal(unknown.status, 'blocked');
  assert.deepEqual(unknown.diagnostics.unresolved, [{ node: 'a', input: 'missing' }]);
  assert.equal(executeWaves(parseSop('@a exec.noop'), registry, { maxWaves: 0 }).status, 'limit');
  assert.equal(executeWaves(parseSop('@a graph.definition'), registry).status, 'quiescent');
  const widthLimit = executeWaves(parseSop('@a exec.noop\n@b exec.noop'), registry, { maxFirings: 1 });
  assert.equal(widthLimit.status, 'limit');
  assert.deepEqual(widthLimit.pending, ['a', 'b']);
  assert.deepEqual(widthLimit.waves, []);
  const dependency = parseSop('@a exec.noop\n@b exec.noop input=$a');
  const normal = executeWaves(dependency, registry);
  assert.throws(() => replayWaves(dependency, [{ number: 1, firings: normal.waves.flatMap((wave) => wave.firings) }]),
    /Unfinished firing dependency/);
});

test('A stage policy can schedule a declared repair after observing a missing prerequisite', async () => {
  const { executeWireStage, parseWireStages } = await import('../src/core/wire-stages.mjs');
  const stages = parseWireStages(`
@repairable wire.stage name=repairable input_schema=example_request output_schema=example_answer rule_world=example.rules entry=exec.setup interface=example root=true internal_type=exec.result internal_type=exec.supply internal_type=data.value policy=exec.policy policy_world=repair.rules output_type=example.answer
`);
  const setup = parseGraphRules(`
@derive graph.rule when="req.value expected=?expected" emit="exec.result ref.input=?expected"
`);
  const policy = parseGraphRules(`
@supply_default graph.rule when="wire.diagnostic status=unresolved expected=default" emit="exec.supply output=$default"
`);
  const registry = new Map([
    ['exec.setup', graphRulePrimitive(setup)],
    ['exec.policy', graphRulePrimitive(policy)],
    ['exec.supply', { execute: (_input, node) => ({
      add: [{ id: attrFirst(node, 'output'), type: 'data.value', attrs: { value: ['fallback'] } }],
    }) }],
    ['exec.result', { execute: ([data]) => ({
      add: [{ id: 'answer', type: 'example.answer', attrs: { value: [attrFirst(data, 'value')] } }],
    }) }],
  ]);
  const stage = stages.get('repairable');
  const recovered = executeWireStage(parseSop('@request req.value expected=default'), stage, registry);
  assert.equal(recovered.status, 'quiescent');
  assert.equal(attrFirst(recovered.outputs[0], 'value'), 'fallback');
  const diagnostic = recovered.wires.find((wire) => wire.type === 'wire.diagnostic');
  assert.equal(attrFirst(diagnostic, 'expected'), 'default');
  assert.equal(attrFirst(recovered.wires.find((wire) => wire.type === 'exec.policy'), 'rule_world'), 'repair.rules');
  const policyEvidence = recovered.waves.flatMap((wave) => wave.firings)
    .find((firing) => firing.type === 'exec.policy').evidence;
  assert.equal(policyEvidence[0].rule, 'supply_default');
  assert.deepEqual(replayWaves(recovered.initial, recovered.waves), recovered.wires);

  const blocked = executeWireStage(parseSop('@request req.value expected=other'), stage, registry);
  assert.equal(blocked.status, 'blocked');
  assert.deepEqual(blocked.outputs, []);
  assert.equal(blocked.waves.filter((wave) => wave.observations?.length).length, 1);
  assert.deepEqual(replayWaves(blocked.initial, blocked.waves), blocked.wires);
});

test('Graph activation rounds are fair and enforce the firing bound', () => {
  const input = parseSop('@one seed.flag\n@two seed.flag');
  const rules = parseGraphRules(`
@derive graph.rule when="seed.flag id=?seed" emit="data.flag ref.source=?seed"
@watch graph.rule when="seed.flag id=?seed" emit="event.flag ref.source=?seed"
`);
  const result = runGraphProgram(input, rules);
  assert.deepEqual(result.firings.map((firing) => firing.rule), ['derive', 'watch', 'derive', 'watch']);
  assert.throws(() => runGraphProgram(input, rules, { maxFirings: 3 }), /Graph rule firing limit/);
});

test('SOP stage dependencies determine schedule and reject invalid boundary edges', async () => {
  const { parseWireStages } = await import('../src/core/wire-stages.mjs');
  const first = '@start wire.stage name=first input_schema=source output_schema=intermediate rule_world=one interface=graph root=true output_type=data.next';
  const second = '@next wire.stage name=second input_schema=intermediate output_schema=terminal rule_world=two interface=graph after=first input_type=data.next output_type=data.done';
  assert.deepEqual([...parseWireStages(`${second}\n${first}`).keys()], ['first', 'second']);
  assert.throws(() => parseWireStages(`${first}\n${second.replace('after=first', '')}`), /Invalid stage edge/i);
  assert.throws(() => parseWireStages(`${first}\n${second.replace('after=first', 'after=other')}`), /Unknown stage dependency/);
  assert.throws(() => parseWireStages(`${first}\n${second.replace('input_schema=intermediate', 'input_schema=typo')}`),
    /Incompatible stage edge/);
  assert.throws(() => parseWireStages(`${first}\n${second.replace('input_type=data.next', 'input_type=data.other')}`),
    /Incompatible stage edge/);
  const cycle = second.replace('after=first', 'after=second').replace('input_schema=intermediate', 'input_schema=terminal')
    .replace('input_type=data.next', 'input_type=data.done');
  assert.throws(() => parseWireStages(`${first}\n${cycle}`), /Stage dependency cycle/);
});

test('Stage handoffs reject undeclared writes and require nonempty evidence for a recognized request', async () => {
  const { executeWireStage, parseWireStages } = await import('../src/core/wire-stages.mjs');
  const stage = parseWireStages(`@gate wire.stage name=gate root=true input_schema=input output_schema=output
    entry=exec.pass rule_world=example interface=graph input_type=req.value output_type=reply.value
    require_on_input="req.value => reply.value nonempty.text=true"`).get('gate');
  const seed = parseSop('@request req.value');
  const run = (wires) => executeWireStage(seed, stage, new Map([['exec.pass', { execute: () => ({ add: parseSop(wires) }) }]]));
  assert.throws(() => run('@bad foreign.value'), /Undeclared write/);
  assert.throws(() => run(''), /Missing stage evidence/);
  assert.throws(() => run('@bad reply.value text=" "'), /Missing stage evidence/);
  assert.equal(run('@good reply.value text="Done"').outputs[0].id, 'good');
});

test('a stage cannot commit a reply derived from an invalid internal proof', async () => {
  const { executeWireStage, parseWireStages } = await import('../src/core/wire-stages.mjs');
  const stage = parseWireStages(`@proof_stage wire.stage name=proof root=true input_schema=input output_schema=output
    entry=exec.graph rule_world=example interface=graph input_type=req.value input_type=data.source
    internal_type=proof.witness output_type=reply.value`).get('proof');
  const schema = new SchemaValidator();
  schema.loadSchemaText(`
    @request core.type of=req.value
    @source core.type of=data.source
    @witness core.type of=proof.witness
    @members core.slot of=proof.witness key=members kind=ref type=data.source many=true required=true
    @reply core.type of=reply.value
  `);
  const graph = parseGraphRules(`
    @gather graph.rule when="req.value" collect="data.source as=?members" emit="proof.witness refs.members=?members"
    @reply graph.rule stage=1 when="proof.witness" emit="reply.value"
  `);
  const registry = new Map([['exec.graph', graphRulePrimitive(graph)]]);
  const schemas = new Map([['input', schema], ['output', schema]]);
  const run = (source) => executeWireStage(parseSop(source), stage, registry, { schemas });
  assert.throws(() => run('@request req.value\n@unselected foreign.result'),
    /Invalid output from stage proof: .*"kind":"open-key".*"key":"members"/u);
  const valid = run('@request req.value\n@source data.source\n@unselected foreign.result');
  assert.equal(valid.status, 'quiescent');
  assert.deepEqual(valid.outputs.map(({ type }) => type), ['reply.value']);
  assert.ok(valid.wires.some(({ id }) => id === 'unselected'));
});

test('Serialized partial and complete circuits retain activation receipts across resume', async () => {
  const { executeWireStage, parseWireStages } = await import('../src/core/wire-stages.mjs');
  const stage = parseWireStages(`@stage wire.stage name=check root=true input_schema=source output_schema=target
    entry=exec.setup rule_world=example interface=graph input_type=data.source internal_type=exec.work
    output_type=data.result require_output="data.result"`).get('check');
  const registry = new Map([
    ['exec.setup', { execute: () => ({ add: parseSop('@work exec.work input=$seed output=$result') }) }],
    ['exec.work', { execute: ([seed]) => ({ add: [{
      id: 'result', type: 'data.result', attrs: { value: [writeVal(attrFirst(seed, 'value'))] },
    }] }) }],
  ]);
  const input = parseSop('@seed data.source value=one');
  const first = executeWireStage(input, stage, registry, { maxWaves: 1 });
  assert.equal(first.status, 'limit');
  const reloaded = parseSop(formatSop(first.wires));
  const resumed = executeWireStage(reloaded, stage, registry);
  assert.deepEqual(resumed.waves.flatMap(({ firings }) => firings.map(({ id }) => id)), ['work']);
  const complete = executeWireStage(parseSop(formatSop(resumed.wires)), stage, registry);
  assert.equal(complete.status, 'quiescent');
  assert.deepEqual(complete.waves, []);
  assert.deepEqual(complete.outputs, resumed.outputs);
  const extra = parseSop('@new exec.extra input=$result');
  const extended = executeWaves([...complete.wires, ...extra], new Map([...registry, ['exec.extra', { execute: () => ({}) }]]));
  assert.deepEqual(extended.waves.flatMap(({ firings }) => firings.map(({ id }) => id)), ['new']);
});

test('A spawned fork and join retains its order under shuffled declaration and value intervention', () => {
  const seed = parseSop(`
@join exec.join input=$left.result input=$right.result output=$answer
@start exec.graph input=$source
@source seed.pair left=A right=B
`);
  const program = parseGraphRules(`
@fork.left graph.rule when="seed.pair left=?value" emit="seed.item as=?value_wire value=?value" emit="exec.copy ref.input=?value_wire output=$left.result"
@fork.right graph.rule when="seed.pair right=?value" emit="seed.item as=?value_wire value=?value" emit="exec.copy ref.input=?value_wire output=$right.result"
`);
  const registry = new Map([
    ['exec.graph', graphRulePrimitive(program)],
    ['exec.copy', { execute([input], node) {
      assert.ok(Object.isFrozen(input.attrs.value));
      return { add: [{ id: attrFirst(node, 'output'), type: 'result.item', attrs: { value: [...input.attrs.value] } }] };
    } }],
    ['exec.join', { execute(inputs, node) {
      const text = inputs.map((wire) => attrFirst(wire, 'value')).join(' and ');
      return { add: [{ id: attrFirst(node, 'output'), type: 'result.answer', attrs: { text: [writeVal(text, 'string')] } }] };
    } }],
  ]);
  const answer = (run) => attrFirst(run.wires.find(({ id }) => id === 'answer'), 'text');
  const run = executeWaves(seed, registry);
  const shuffled = executeWaves(seed.slice().reverse(), registry);
  assert.deepEqual(run.waves, shuffled.waves);
  assert.equal(answer(run), 'A and B');
  assert.deepEqual(run.waves.map(({ firings }) => firings.map(({ type }) => type)),
    [['exec.graph'], ['exec.copy', 'exec.copy'], ['exec.join']]);
  const changed = seed.map((wire) => wire.id === 'source' ? { ...wire, attrs: { ...wire.attrs, left: ['C'] } } : wire);
  assert.equal(answer(executeWaves(changed, registry)), 'C and B');
  const withoutRight = seed.map((wire) => wire.id === 'source' ? { ...wire, attrs: { left: ['A'] } } : wire);
  const blocked = executeWaves(withoutRight, registry);
  assert.equal(blocked.status, 'blocked');
  assert.equal(answer(blocked), undefined);
  assert.deepEqual(blocked.diagnostics.unresolved, [{ node: 'join', input: 'right.result' }]);
});
