import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { verify as verifyText } from '../supplied-text-transfer/oracle.mjs';
import { dependsOn, inspect as verifyReshape, sourceMatches } from '../reshape-transfer/oracle.mjs';

const goalTypes = {
  extract: ['plan.extract_goal'],
  edit: ['plan.edit_goal'],
  shorten: ['plan.edit_goal', 'plan.extract_goal'],
  bullets: ['plan.reshape_goal'],
  paragraph: ['plan.reshape_goal'],
};
const transformation = /^tool\.(?:edit_scan|edit_apply|segment_extract|select_extract|join_extract|reshape)$/u;

function outputs(turn, name) {
  const stage = turn.stages.find(item => item.name === name);
  return parseSop(stage?.output ?? '');
}

export function exactPassage(row, circuit) {
  const inputs = circuit.byType('turn.input');
  if (inputs.length !== 1) return undefined;
  return circuit.byType('turn.passage').find(passage =>
    attrFirst(passage, 'turn') === inputs[0].id && sourceMatches(row, circuit, passage));
}

function assessBudget(row, circuit, reply) {
  if (row.mode !== 'extract') return null;
  const chat = circuit.byType('chat.reply').find(wire => attrFirst(wire, 'text') === reply);
  const effect = circuit.get(attrFirst(chat, 'source'));
  const selection = circuit.get(attrFirst(effect, 'selection'));
  return {
    expected: row.payload.length,
    exact: selection?.type === 'tool.extract_selection'
      && attrFirst(selection, 'mode') === 'exact' && Number(attrFirst(selection, 'limit')) === row.payload.length,
  };
}

export function inspect(row, turn) {
  const { circuit, meta, reply } = turn;
  const result = { id: row.id, mode: row.mode, reader: meta.nluStatus, status: meta.status };
  if (result.reader !== 'ok') return { ...result, complete: null };

  const passage = exactPassage(row, circuit);
  const semantics = outputs(turn, 'syntax_to_semantics');
  const goals = outputs(turn, 'syntax_to_plan');
  const receipts = circuit.byType('exec.receipt');
  const active = receipts.filter(receipt => attrFirst(receipt, 'scope') === 'tool_execution')
    .map(receipt => circuit.get(attrFirst(receipt, 'activation')))
    .filter(wire => transformation.test(wire?.type ?? ''));
  if (row.reason) {
    const execution = verifyText({ ...row, family: 'control', origin: 'authored' }, turn);
    const routed = active.length > 0 || execution.routed
      || goals.some(({ type }) => Object.values(goalTypes).some(types => types.includes(type)));
    return { ...result, source: Boolean(passage), routed, control: row.reason, complete: !routed };
  }

  const linked = wire => Boolean(passage && dependsOn(circuit, wire, passage.id));
  const semantic = semantics.some(linked);
  const goal = goals.some(wire => goalTypes[row.mode].includes(wire.type) && linked(wire));
  const tool = active.some(linked);
  const reshape = row.mode === 'bullets' || row.mode === 'paragraph';
  const effect = reshape
    ? verifyReshape({ ...row, count: row.mode === 'bullets' ? row.units.length : 1 }, turn)
    : verifyText({ ...row, family: row.mode === 'extract' ? 'summary' : row.mode, origin: 'authored', expected: row.payload }, turn);
  const exactReply = reshape ? effect.wording
    : row.allowed ? row.allowed.includes(reply) : reply === row.payload.join(' ');
  const budget = assessBudget(row, circuit, reply);
  const publicEffect = reshape ? effect.backed : effect.receiptBacked;
  const linkedEffect = effect.exactSource ?? effect.exactScope;
  return {
    ...result, source: Boolean(passage), semantic, goal, tool, publicEffect, linkedEffect, exactReply,
    ...(budget && { budget }),
    complete: Boolean(effect.complete && goal && tool && exactReply && (!budget || budget.exact)),
  };
}
