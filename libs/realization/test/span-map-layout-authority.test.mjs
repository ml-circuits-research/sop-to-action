import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { executeWaves } from '../../kernel/src/wave-executor.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { sourceEnvelope } from '../../../src/nlu/source-envelope.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { verifySpanMap } from '../../execution/src/span-map.mjs';

const payload = 'Bring the 🧰 inside.';
const source = payload + ' ' + payload;
const text = 'Give me a bullet list from this report with two points and no wording changes: ' + source;
const syntax = [
  '@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact',
  '@recipient syntax.nominal head="me"',
  '@artifact syntax.nominal dependent="a" dependent="bullet" head="list"',
  '@source_edge syntax.relation from=$artifact to=$source marker="from"',
  '@source syntax.nominal dependent="this" head="report"',
  '@amount syntax.nominal head="points" dependent="two"',
  '@output syntax.relation from=$artifact to=$group marker="with"',
  '@preserve syntax.nominal head="changes" dependent="no" dependent="wording"',
  '@group syntax.coordination conjunct=$amount conjunct=$preserve conjunction="and"',
].join('\n');

const withSlots = (wire, attrs) => ({ ...wire, attrs: { ...wire.attrs, ...attrs } });
const ref = id => writeVal(id, 'ref');
const quoted = value => writeVal(value, 'string');
const findType = (wires, type) => {
  const matching = wires.filter(wire => wire.type === type);
  assert.equal(matching.length, 1, type);
  return matching[0];
};

test('a native-verified exact payload under a different layout policy cannot authorize a bullet reply', async (t) => {
  const app = await createSynthesizer({
    storage: 'memory',
    nluReader: {
      async parse() {
        return { status: 'ok', sop: syntax, admission: sourceEnvelope(text) };
      },
      async close() {},
    },
  });
  t.after(() => app.close());
  const turn = await app.createSession().turn(text, { captureStages: true });
  assert.equal(turn.reply, '- ' + payload + '\n- ' + payload);
  const capture = turn.stages.find(stage => stage.name === 'result_to_reply');
  const original = parseSop(capture.input).filter(wire => wire.id !== 'stage.result_to_reply.entry');
  const goal = findType(original, 'plan.reshape_goal');
  const step = findType(original, 'plan.reshape_step');
  assert.equal(attrFirst(goal, 'output_layout'), 'bullet_lines');
  assert.equal(attrFirst(step, 'output_layout'), 'bullet_lines');
  assert.equal(attrFirst(goal, 'count'), '2');
  assert.equal(attrFirst(step, 'count'), '2');

  const native = findType(original, 'tool.reshape_result');
  const receiptIds = attrValues(native, 'unit');
  assert.equal(receiptIds.length, 2);
  const verified = findType(original, 'tool.span_map_result');
  const oldVerification = findType(original, 'tool.verify_span_map');
  const paragraph = original.find(wire => wire.id === 'span.map.paragraph');
  const paragraphPolicy = {
    ...withSlots(paragraph, { source_gap: [writeVal('whitespace')], number_mark: [] }),
    id: 'fixture.whitespace_paragraph',
  };
  const oldContext = attrFirst(oldVerification, 'context');
  assert.equal(oldContext, 'span.map.bullets');
  const paragraphVerification = {
    ...withSlots(oldVerification, {
      context: [ref(paragraphPolicy.id)],
      input: attrValues(oldVerification, 'input').map(id => ref(id === oldContext ? paragraphPolicy.id : id)),
    }),
    id: 'fixture.verify_paragraph',
  };
  const replaced = [
    ...original.filter(wire => ![verified.id, oldVerification.id, 'receipt.' + oldVerification.id].includes(wire.id))
      .map(wire => {
        if (wire.id === native.id) return withSlots(wire, { value: [quoted(source)] });
        const index = receiptIds.indexOf(wire.id);
        if (index < 0) return wire;
        const start = index * (payload.length + 1);
        return withSlots(wire, { output_start: [writeVal(start)], output_end: [writeVal(start + payload.length)] });
      }),
    paragraphPolicy,
    paragraphVerification,
  ];
  const operands = new Set(attrValues(paragraphVerification, 'input'));
  const independent = executeWaves(
    replaced.filter(wire => operands.has(wire.id) || wire.id === paragraphVerification.id),
    new Map([['tool.verify_span_map', { execute: verifySpanMap }]]),
    { scope: 'effect_verification' },
  );
  assert.equal(independent.status, 'quiescent');
  const otherMap = findType(independent.wires, 'tool.span_map_result');
  assert.equal(attrFirst(otherMap, 'status'), 'verified');
  assert.deepEqual(attrValues(otherMap, 'unit'), receiptIds);
  const otherReceipt = independent.wires.find(wire => wire.id === 'receipt.' + paragraphVerification.id);
  assert.ok(otherReceipt);
  assert.equal(attrFirst(otherReceipt, 'scope'), 'effect_verification');
  assert.deepEqual(attrValues(otherReceipt, 'writes'), [otherMap.id]);

  const input = [...replaced, otherMap, otherReceipt];
  const { validator, program: [{ stage, registry, limits }] } = compileWireProgram(null, 'result_to_reply');
  const validation = validator.validate(input.filter(wire => stage.inputTypes.has(wire.type)), {
    strictUnknownTypes: true, referenceWires: input,
  });
  assert.deepEqual(validation.violations, []);
  const evaluation = executeWireStage(input, stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  });
  assert.equal(evaluation.status, 'quiescent');
  assert.ok(!evaluation.wires.some(wire => wire.type === 'sem.realized_effect'));
  assert.ok(!evaluation.outputs.some(wire => wire.type === 'cnl.render' && attrValues(wire, 'input').includes(native.id)));
});
