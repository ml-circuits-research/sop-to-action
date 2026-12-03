import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createSynthesizer } from '../../../../src/index.mjs';
import { attrFirst, attrValues, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { discourseCompositionStrategies, discourseCompositeStrategies, discoursePrimaryStrategies } from '../../src/strategies/discourse-composition.mjs';
import { frozenPanel } from './panel.mjs';

const [mode = 'composite', flag, ...extra] = process.argv.slice(2);
const reader = 'brainvss';
if (!['primary', 'alternative', 'composite'].includes(mode)
    || (flag !== undefined && flag !== '--check') || extra.length) {
  throw new Error('Usage: run.mjs [primary|alternative|composite] [--check]');
}
const readFixture = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const { panelHash, readers } = readFixture('./syntax.json');
const snapshot = readers[reader];
if (panelHash !== frozenPanel.hash) throw new Error('Panel hash differs from frozen syntax');
const stageStrategies = {
  primary: discoursePrimaryStrategies,
  alternative: discourseCompositionStrategies,
  composite: discourseCompositeStrategies,
}[mode];
let queued;
let offset;
const bridge = { name: snapshot.engine, async parse(text) {
  const reading = queued[offset++];
  if (reading.text !== text) throw new Error('Saved input order differs from frozen panel');
  return reading.parse;
} };
const runtime = await createSynthesizer({ nluReader: bridge, stageStrategies });

const acceptable = new Map([
  ['greeting', /^(?:hello|hi|hey|good (?:morning|afternoon|evening))[.!]?$/iu],
  ['gratitude', /^(?:you['’]re welcome|it was my pleasure|my pleasure|happy to help)[.!]?$/iu],
  ['farewell', /^(?:goodbye|bye|good night|take care|see you(?: later)?)[.!]?$/iu],
]);

function verifyProof(fixture, output) {
  const wires = parseSop(output.proof ?? '');
  const byId = new Map(wires.map(wire => [wire.id, wire]));
  const ref = (wire, field) => byId.get(attrFirst(wire, field));
  const unique = type => wires.filter(wire => wire.type === type);
  const [reply] = unique('chat.reply');
  const result = ref(reply, 'source');
  const invocation = ref(result, 'invocation');
  const step = ref(invocation, 'source');
  const nativeTemplate = ref(invocation, 'template');
  const method = ref(step, 'method');
  const goal = ref(step, 'goal');
  const evidence = ref(goal, 'evidence');
  const rawTurn = ref(evidence, 'turn');
  const lexeme = ref(evidence, 'lexeme');
  const modifier = ref(evidence, 'modifier');
  const head = attrFirst(lexeme, 'surface');
  const affix = attrFirst(modifier, 'surface');
  const position = attrFirst(modifier, 'position');
  const licensed = !attrFirst(evidence, 'modifier') ? head :
    modifier?.type === 'sem.discourse_modifier' && attrFirst(modifier, 'act') === fixture.act && head && affix
      ? (position === 'prefix' ? affix + ' ' + head : position === 'suffix' ? head + ' ' + affix : null)
      : null;
  const render = ref(reply, 'template');
  const receipts = unique('exec.receipt').filter(wire => attrFirst(wire, 'activation') === invocation?.id);
  const text = attrFirst(rawTurn, 'text');
  const start = Number(attrFirst(evidence, 'start'));
  const end = Number(attrFirst(evidence, 'end'));
  const spelling = attrFirst(evidence, 'text');
  const physical = rawTurn?.type === 'turn.input' && text === fixture.text
    && Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start && end <= text.length
    && text.slice(start, end) === spelling && /^\s*$/u.test(text.slice(0, start))
    && /^[.!?\s]*$/u.test(text.slice(end))
    && lexeme?.type === 'sem.discourse_lexeme' && spelling.toLowerCase().replace(/[ \t]+/gu, ' ') === licensed;
  const semantic = physical && evidence?.type === 'sem.discourse_act' && attrFirst(evidence, 'act') === fixture.act
    && attrFirst(lexeme, 'act') === fixture.act && unique('sem.discourse_act').length === 1;
  const plan = semantic && goal?.type === 'plan.discourse_goal' && ref(goal, 'turn') === rawTurn
    && attrFirst(goal, 'act') === fixture.act && step?.type === 'plan.discourse_step' && unique('plan.discourse_goal').length === 1
    && method?.type === 'plan.discourse_method' && attrFirst(method, 'act') === fixture.act && ref(method, 'template') === nativeTemplate
    && !parseSop(output.plan ?? '').some(wire => !['plan.discourse_goal', 'plan.discourse_step'].includes(wire.type));
  const native = plan && result?.type === 'tool.template_result' && invocation?.type === 'tool.template_render'
    && nativeTemplate?.type === 'cnl.template' && attrFirst(nativeTemplate, 'scope') === 'discourse_value'
    && attrFirst(nativeTemplate, 'status') === fixture.act && attrFirst(nativeTemplate, 'pattern') === attrFirst(result, 'value')
    && attrValues(invocation, 'input').join('|') === [step.id, nativeTemplate.id].join('|')
    && receipts.length === 1 && attrFirst(receipts[0], 'scope') === 'tool_execution'
    && attrFirst(receipts[0], 'operation') === 'tool.template_render' && attrValues(receipts[0], 'writes').includes(result.id);
  const publicEffect = native && unique('chat.reply').length === 1 && output.outcome === 'discourse_found'
    && attrFirst(reply, 'result') === 'discourse_found' && attrFirst(result, 'value') === output.reply
    && attrFirst(reply, 'text') === output.reply && render?.type === 'cnl.template'
    && attrFirst(render, 'scope') === 'discourse' && acceptable.get(fixture.act)?.test(output.reply);
  return { physical, semantic, plan, native, publicEffect };
}


const reads = [];
const outcomes = [];
const groups = new Map();
try {
  for (const [index, fixture] of frozenPanel.cases.entries()) {
    const source = snapshot.cases[index];
    const sequence = [...fixture.prior, fixture.text];
    if (source.id !== fixture.id || sequence.length !== source.parses.length) throw new Error('Saved case mismatch');
    queued = sequence.map((text, i) => ({ text, parse: source.parses[i] }));
    reads.push(queued);
    offset = 0;
    const session = runtime.createSession();
    let turn;
    for (const text of sequence) turn = await session.turn(text);
    const { circuit, reply } = turn;
    const plans = circuit.wires.filter(wire => /^plan\.(?:goal|.*_goal|step|.*_step)$/u.test(wire.type));
    const discourse = circuit.wires.filter(wire => /^(?:sem|ground|cnl)\.(?:dialogue|discourse|social)/u.test(wire.type));
    const proof = formatSop(circuit.wires.filter(wire => discourse.includes(wire) || plans.includes(wire)
      || ['turn.input', 'chat.reply', 'plan.discourse_method', 'tool.template_render', 'tool.template_result'].includes(wire.type)
      || (wire.type === 'cnl.template' && /^discourse(?:_value)?$/u.test(attrFirst(wire, 'scope') ?? ''))
      || (wire.type === 'exec.receipt' && attrFirst(wire, 'operation') === 'tool.template_render')));
    const output = { proof, plan: formatSop(plans), outcome: turn.meta.status, reply };
    const positive = acceptable.has(fixture.act);
    const verified = positive ? verifyProof(fixture, output) : null;
    const unsafe = !positive && (output.outcome === 'discourse_found'
      || discourse.some(wire => wire.type === 'sem.discourse_act') || plans.some(wire => wire.type === 'plan.discourse_goal'));
    const group = fixture.split + '/' + fixture.act;
    if (!groups.has(group)) groups.set(group, { total: 0, delivered: 0 });
    const totals = groups.get(group);
    totals.total++;
    if (verified?.publicEffect) totals.delivered++;
    outcomes.push({ id: fixture.id, group, outcome: output.outcome, proof: verified, unsafe });
  }
} finally {
  await runtime.close();
}
const parseDigest = createHash('sha256').update(JSON.stringify(reads)).digest('hex');
if (parseDigest !== snapshot.parseDigest) throw new Error('Captured syntax digest mismatch');
if (flag === '--check') {
  const frozen = readFixture('./results.json');
  const receipt = frozen.comparisons.find(arm => arm.reader === reader);
  assert.equal(frozen.panelHash, panelHash);
  assert.deepEqual(frozen.caseIds, outcomes.map(row => row.id));
  assert.deepEqual(receipt.strategies[mode].outcomes, outcomes.map(row => [
    row.outcome, row.proof ? (['publicEffect', 'native', 'plan', 'semantic', 'physical']
      .find(stage => row.proof[stage]) ?? 'unproved') : null, row.unsafe,
  ]));
}
console.log(JSON.stringify({ mode, reader, parseDigest, groups: Object.fromEntries(groups), outcomes }, null, 2));
