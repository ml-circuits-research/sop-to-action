import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrValues, parseSop } from '../../kernel/src/sop.mjs';

function validate(validator, wires, referenceWires = []) {
  const check = validator.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!check.ok) throw new Error(`Invalid stage circuit: ${JSON.stringify(check.violations[0])}`);
}

export function parseHistoryPolicy(source, validator, carryTypes) {
  const wires = parseSop(source);
  validate(validator, wires);
  if (wires.length !== 1 || wires[0].type !== 'session.history_policy') throw new Error('Invalid session history policy');
  const retainedTypes = attrValues(wires[0], 'carry_type');
  const barrierTypes = attrValues(wires[0], 'barrier_type');
  const types = [...retainedTypes, ...barrierTypes];
  if (!retainedTypes.length || new Set(types).size !== types.length || types.some(type => !carryTypes.has(type))) {
    throw new Error('Invalid session history policy carry type');
  }
  return { carryTypes: retainedTypes, barrierTypes };
}

function latestTypedFrame(history, sessionId, types, beforeTurn) {
  let chosen = null;
  for (const type of types) {
    const candidate = history.latestOfType(sessionId, type, { beforeTurn });
    if (candidate && (!chosen || candidate.turn > chosen.turn)) chosen = candidate;
  }
  return chosen;
}

function selectHistoryFrame(history, sessionId, frontier, policy, number) {
  if (!policy || !frontier) return frontier;
  if (frontier.wires.some(({ type }) => policy.barrierTypes.includes(type))) return null;
  if (frontier.wires.some(({ type }) => policy.carryTypes.includes(type))) return frontier;
  const boundary = latestTypedFrame(history, sessionId, policy.barrierTypes, number);
  const selected = latestTypedFrame(history, sessionId, policy.carryTypes, number);
  return selected && (!boundary || selected.turn > boundary.turn) ? selected : null;
}

export function historyTurnInput({ history, sessionId, policy, carryTypes, validator, beforeTurn }) {
  const frontier = history.latest(sessionId, { beforeTurn });
  const number = beforeTurn ?? (frontier?.turn ?? 0) + 1;
  const selected = selectHistoryFrame(history, sessionId, frontier, policy, number);
  if (!selected) return { number, wires: [] };

  const carried = selected.wires;
  if (!Number.isSafeInteger(selected.turn) || selected.turn < 1 || selected.turn >= number
    || carried.some(wire => !carryTypes.has(wire.type) || !wire.id.startsWith('carry.' + selected.turn + '.'))) {
    throw new Error('Invalid historical frame');
  }
  validate(validator, carried);
  if (selected.turn === number - 1) return { number, wires: carried };

  const view = new Circuit().makeWire('session.history_view', 'session.history_view', {
    source_turn: selected.turn, current_turn: number, input: carried.map(wire => wire.id),
  }, { input: 'ref' });
  validate(validator, [view], carried);
  return { number, wires: [...carried, view] };
}
