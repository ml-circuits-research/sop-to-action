import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { executeWireStage } from '../src/core/wire-stages.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { sourceEnvelope } from '../src/nlu/source-envelope.mjs';
import { compileWireProgram } from '../src/runtime/program.mjs';

const opening = 'Give me a bullet list from this report with two points and ';
const body = 'Carry the 🧰 inside. Carry the 🧰 inside.';
const grammar = [
  '@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact',
  '@recipient syntax.nominal head="me"',
  '@artifact syntax.nominal dependent="a" dependent="bullet" head="list"',
  '@source_edge syntax.relation from=$artifact to=$source marker="from"',
  '@source syntax.nominal dependent="this" head="report"',
  '@amount syntax.nominal head="points" dependent="two"',
  '@output syntax.relation from=$artifact to=$group marker="with"',
  '@preserve syntax.nominal head="changes" dependent="no" dependent="wording"',
  '@group syntax.coordination conjunct=$amount conjunct=$preserve conjunction="and"',
];

async function converse(t, tail = 'no wording changes', syntax = grammar) {
  const text = opening + tail + ': ' + body;
  const admission = sourceEnvelope(text);
  assert.ok(admission);
  const app = await createSynthesizer({
    storage: 'memory',
    nluReader: {
      async parse() {
        return { status: 'ok', sop: syntax.join('\n'), admission };
      },
      async close() {},
    },
  });
  t.after(() => app.close());
  return app.createSession().turn(text, { captureStages: true });
}

const stageOutput = (turn, name) => parseSop(turn.stages.find(stage => stage.name === name).output);
const replace = (wires, id, slot, tokens) => wires.map(wire => wire.id === id
  ? { ...wire, attrs: { ...wire.attrs, [slot]: tokens } }
  : wire);
const ofType = (wires, type) => {
  const candidates = wires.filter(wire => wire.type === type);
  assert.equal(candidates.length, 1, type);
  return candidates[0];
};

function replay(turn, name, mutate = wires => wires) {
  const capture = turn.stages.find(stage => stage.name === name);
  const { validator, program: [{ stage, registry, limits }] } = compileWireProgram(null, name);
  const original = parseSop(capture.input).filter(wire => wire.id !== 'stage.' + stage.name + '.entry');
  const input = mutate(original);
  const check = validator.validate(input.filter(wire => stage.inputTypes.has(wire.type)), {
    strictUnknownTypes: true, referenceWires: input,
  });
  assert.deepEqual(check.violations, []);
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const result = executeWireStage(input, stage, registry, { ...limits, schemas, captureInterruptions: true });
  assert.ok(result.status === 'quiescent' || (name === 'effect_verification' && result.status === 'contract'),
    result.diagnostics?.requirement ?? result.status);
  return result;
}

test('independent actions and unlicensed preservation scope stop before executing a reshape', async (t) => {
  const [wantWording] = grammar.filter(wire => wire.startsWith('@preserve '));
  for (const [tail, syntax] of [
    ['no wording changes and translate it', [
      ...grammar,
      '@other syntax.clause form=imperative verb="translate" complement=$it',
      '@it syntax.nominal head="it"',
      '@parallel syntax.coordination conjunction="and" conjunct=$clause conjunct=$other',
    ]],
    ['some wording changes', grammar.map(wire => wire === wantWording ? wire.replace('"no"', '"some"') : wire)],
    ['no wording changes for managers', [
      ...grammar,
      '@audience syntax.nominal head="managers"',
      '@limit syntax.relation from=$preserve to=$audience marker="for"',
    ]],
    ['no formatting changes', grammar.map(wire => wire === wantWording ? wire.replace('"wording"', '"formatting"') : wire)],
  ]) {
    const result = await converse(t, tail, syntax);
    assert.ok(!stageOutput(result, 'syntax_to_plan').some(wire => wire.type === 'plan.reshape_goal'), tail);
    assert.ok(!stageOutput(result, 'tool_execution').some(wire => wire.type === 'tool.reshape_result'), tail);
  }
});

test('refinement requires the exact known obligation and a compatible declared method', async (t) => {
  const turn = await converse(t);
  assert.equal(turn.reply, '- Carry the 🧰 inside.\n- Carry the 🧰 inside.');
  const goal = ofType(stageOutput(turn, 'syntax_to_plan'), 'plan.reshape_goal');
  const [requirement] = attrValues(goal, 'required_effect');
  assert.ok(requirement);
  const accepted = [];
  for (const [label, mutate] of [
    ['unknown property', wires => replace(wires, requirement, 'property', ['formatting'])],
    ['unknown equivalence', wires => replace(wires, requirement, 'equivalence', ['ignore_spelling'])],
    ['unlicensed property even when a method claims it', wires =>
      replace(wires, requirement, 'property', ['formatting']).map(wire => wire.type === 'plan.reshape_method'
        && attrFirst(wire, 'output_layout') === 'bullet_lines'
        ? { ...wire, attrs: { ...wire.attrs, effect_property: ['formatting'] } }
        : wire)],
    ['omitted requested effect', wires => replace(wires, goal.id, 'required_effect', [])],
    ['duplicated requested effect', wires => replace(wires, goal.id, 'required_effect',
      ['$' + requirement, '$' + requirement])],
    ['effect crossed to another frame', wires => {
      const original = wires.find(wire => wire.id === requirement);
      const frame = wires.find(wire => wire.id === attrFirst(original, 'frame'));
      return [...replace(wires, requirement, 'frame', ['$other.frame']), { ...frame, id: 'other.frame' }];
    }],
    ['method without declared capability', wires => wires.map(wire => wire.type === 'plan.reshape_method'
      && attrFirst(wire, 'output_layout') === 'bullet_lines'
      ? { ...wire, attrs: { ...wire.attrs, effect_property: [], effect_equivalence: [] } }
      : wire)],
  ]) {
    const result = replay(turn, 'plan_refinement', mutate);
    if (result.outputs.some(wire => wire.type === 'plan.reshape_step')) accepted.push(label);
  }
  assert.deepEqual(accepted, []);
});

test('lowering refuses omitted, extra, repeated, or crossed proof references', async (t) => {
  const turn = await converse(t);
  const refined = stageOutput(turn, 'plan_refinement');
  const step = ofType(refined, 'plan.reshape_step');
  const proof = ofType(replay(turn, 'plan_refinement').wires, 'plan.reshape_effect_proof');
  const [required] = attrValues(step, 'required_effect');
  const proofRef = '$' + proof.id;
  for (const [label, mutate] of [
    ['omitted step obligation', wires => replace(wires, step.id, 'required_effect', [])],
    ['omitted step effect proof', wires => replace(wires, step.id, 'effect_proof', [])],
    ['duplicate step effect proof', wires => replace(wires, step.id, 'effect_proof', [proofRef, proofRef])],
    ['extra step obligation', wires => {
      const other = { ...wires.find(wire => wire.id === required), id: 'extra.requirement' };
      return [...replace(wires, step.id, 'required_effect', ['$' + required, '$' + other.id]), other];
    }],
    ['crossed effect proof source', wires => {
      const source = wires.find(wire => wire.id === attrFirst(step, 'source'));
      return [...replace(wires, proof.id, 'source', ['$alternate.passage']), { ...source, id: 'alternate.passage' }];
    }],
    ['changed method capability', wires => replace(wires, attrFirst(step, 'method'), 'effect_equivalence', ['ignore_spelling'])],
  ]) {
    const result = replay(turn, 'plan_to_tool', mutate);
    assert.ok(!result.outputs.some(wire => wire.type === 'tool.reshape'), label);
  }
});

test('verification requires unique native receipts for every original source occurrence', async (t) => {
  const turn = await converse(t);
  const execution = stageOutput(turn, 'tool_execution');
  const native = ofType(execution, 'tool.reshape_result');
  const unitIds = attrValues(native, 'unit');
  assert.equal(unitIds.length, 2);
  assert.notEqual(unitIds[0], unitIds[1]);
  const rawUnits = unitIds.map(id => execution.find(wire => wire.id === id));
  assert.equal(attrFirst(rawUnits[0], 'text'), attrFirst(rawUnits[1], 'text'));
  assert.notEqual(attrFirst(rawUnits[0], 'source_start'), attrFirst(rawUnits[1], 'source_start'));
  const verification = ofType(stageOutput(turn, 'effect_verification'), 'tool.span_map_result');
  assert.equal(attrFirst(verification, 'status'), 'verified');
  assert.deepEqual(attrValues(verification, 'unit'), unitIds);
  const invocation = attrFirst(native, 'invocation');
  const source = attrFirst(native, 'source');
  for (const [label, mutate] of [
    ['no occurrence receipts', wires => replace(wires, native.id, 'unit', [])],
    ['only one of the two actual receipts', wires => replace(wires, native.id, 'unit', ['$' + unitIds[0]])],
    ['same receipt used twice', wires => replace(wires, native.id, 'unit', ['$' + unitIds[0], '$' + unitIds[0]])],
    ['same source occurrence copied into two distinct receipts', wires => {
      const crossedStart = replace(wires, unitIds[1], 'source_start', [attrFirst(rawUnits[0], 'source_start')]);
      return replace(crossedStart, unitIds[1], 'source_end', [attrFirst(rawUnits[0], 'source_end')]);
    }],
    ['result wording diverges from native spans', wires => replace(wires, native.id, 'value',
      [JSON.stringify('- Leave the 🧰 outside.\n- Carry the 🧰 inside.')])],
    ['the result cites a different source', wires => {
      const passage = wires.find(wire => wire.id === source);
      return [...replace(wires, native.id, 'source', ['$elsewhere']), { ...passage, id: 'elsewhere' }];
    }],
    ['unit cites a different source', wires => {
      const passage = wires.find(wire => wire.id === source);
      return [...replace(wires, unitIds[1], 'source', ['$elsewhere']), { ...passage, id: 'elsewhere' }];
    }],
    ['a lookalike invocation cannot own a genuine result', wires => {
      const actual = wires.find(wire => wire.id === invocation);
      return [...replace(wires, native.id, 'invocation', ['$claimed']), { ...actual, id: 'claimed' }];
    }],
  ]) {
    const result = replay(turn, 'effect_verification', mutate);
    assert.ok(!result.outputs.some(wire => wire.type === 'tool.span_map_result'
      && attrFirst(wire, 'status') === 'verified'), label);
  }
});

test('realization binds the exact proven map rather than trusting a forged effect', async (t) => {
  const turn = await converse(t);
  const native = ofType(stageOutput(turn, 'tool_execution'), 'tool.reshape_result');
  const verified = ofType(stageOutput(turn, 'effect_verification'), 'tool.span_map_result');
  const call = attrFirst(verified, 'invocation');
  const replyStage = 'result_to_reply';
  const success = output => output.some(wire => wire.type === 'cnl.render'
    && attrValues(wire, 'input').includes(native.id));
  const good = replay(turn, replyStage);
  assert.ok(success(good.outputs));
  const realized = ofType(good.wires, 'sem.realized_effect');
  assert.deepEqual(attrValues(realized, 'unit'), attrValues(native, 'unit'));
  assert.equal(attrFirst(realized, 'verification'), verified.id);
  for (const mutate of [
    wires => wires.filter(wire => wire.id !== verified.id),
    wires => replace(wires, verified.id, 'status', ['invalid']),
    wires => replace(wires, verified.id, 'unit', ['$' + attrFirst(native, 'unit')]),
    wires => {
      const actual = wires.find(wire => wire.id === call);
      return [...replace(wires, verified.id, 'invocation', ['$claimed']), { ...actual, id: 'claimed' }];
    },
  ]) assert.equal(success(replay(turn, replyStage, mutate).outputs), false);
  for (const mutate of [
    wires => {
      const actual = wires.find(wire => wire.id === call);
      const policy = '$span.map.paragraph';
      const inputs = actual.attrs.input.map(token => token === actual.attrs.context[0] ? policy : token);
      return replace(replace(wires, call, 'context', [policy]), call, 'input', inputs);
    },
    wires => {
      const profile = wires.find(wire => wire.id === 'reshape.effect_check.bullets');
      return [...wires, { ...profile, id: 'competing.layout.profile',
        attrs: { ...profile.attrs, policy: ['$span.map.paragraph'] } }];
    },
  ]) {
    const result = replay(turn, replyStage, mutate);
    assert.equal(success(result.outputs), false);
    assert.ok(result.wires.every(wire => wire.type !== 'sem.realized_effect'));
  }
  const forged = replay(turn, replyStage,
    wires => [...replace(wires, verified.id, 'status', ['invalid']), { ...realized, id: 'claimed.effect' }]);
  assert.equal(success(forged.outputs), false);
});

test('coordinated retention and prevention respect the actual polarity of the action', async (t) => {
  const outer = grammar.filter(wire => !wire.startsWith('@preserve ') && !wire.startsWith('@group '))
    .map(wire => wire.startsWith('@output ') ? wire.replace('to=$group', 'to=$amount') : wire);
  const wording = '@wording syntax.nominal dependent="the" head="wording"';
  const group = '@group syntax.coordination conjunct=$clause conjunct=$effect conjunction="and"';
  for (const [tail, action, polarity] of [
    ['keep the wording', 'verb="keep"', 'retain'],
    ['do not change the wording', 'verb="change" auxiliary="do" negation="not"', 'prevent_change'],
    ['do not keep the wording', 'verb="keep" auxiliary="do" negation="not"', null],
    ['change the wording', 'verb="change"', null],
  ]) {
    const reply = await converse(t, tail, [
      ...outer, '@effect syntax.clause form=imperative complement=$wording ' + action, wording, group,
    ]);
    if (polarity === null) {
      assert.ok(!stageOutput(reply, 'syntax_to_plan').some(wire => wire.type === 'plan.reshape_goal'), tail);
      assert.ok(!stageOutput(reply, 'tool_execution').some(wire => wire.type === 'tool.reshape_result'), tail);
    } else {
      const goal = ofType(stageOutput(reply, 'syntax_to_plan'), 'plan.reshape_goal');
      const requirements = parseSop(reply.stages.find(stage => stage.name === 'plan_refinement').input);
      const requirement = requirements.find(wire => wire.id === attrFirst(goal, 'required_effect'));
      assert.equal(attrFirst(requirement, 'polarity'), polarity, tail);
      assert.equal(reply.reply, '- Carry the 🧰 inside.\n- Carry the 🧰 inside.', tail);
    }
  }
});
