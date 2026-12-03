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

function selectHistoryFrame(history, sessionId, frontier, policy) {
  if (!frontier) return {};
  if (!policy) return { selected: frontier };
  if (frontier.wires.some(({ type }) => policy.barrierTypes.includes(type))) return { boundary: frontier };
  if (frontier.wires.some(({ type }) => policy.carryTypes.includes(type))) return { selected: frontier };
  // The frontier has neither type. An exclusive bound at that turn keeps
  // both indexed lookups within the same append-only prefix.
  const boundary = latestTypedFrame(history, sessionId, policy.barrierTypes, frontier.turn);
  const selected = latestTypedFrame(history, sessionId, policy.carryTypes, frontier.turn);
  return selected && (!boundary || selected.turn > boundary.turn) ? { selected } : { boundary };
}

function selectionTrace(frontier, selected, boundary, policy) {
  if (!frontier) return { status: 'no_earlier_frame' };
  const frontierTurn = frontier.turn;
  if (selected) return { status: 'available', frontierTurn, sourceTurn: selected.turn };
  if (!boundary) return { status: 'no_eligible_frame', frontierTurn };
  return {
    status: 'blocked_by_topic_boundary', frontierTurn, barrierTurn: boundary.turn,
    barrierMarkers: boundary.wires.filter(({ type }) => policy.barrierTypes.includes(type)),
  };
}

export function historyTurnInput({ history, sessionId, policy, carryTypes, validator, beforeTurn, traceSelection = false }) {
  const frontier = history.latest(sessionId, { beforeTurn });
  const number = beforeTurn ?? (frontier?.turn ?? 0) + 1;
  const { selected, boundary } = selectHistoryFrame(history, sessionId, frontier, policy);
  const selection = traceSelection ? { selection: selectionTrace(frontier, selected, boundary, policy) } : {};
  if (!selected) return { number, wires: [], ...selection };

  const carried = selected.wires;
  if (!Number.isSafeInteger(selected.turn) || selected.turn < 1 || selected.turn >= number
    || carried.some(wire => !carryTypes.has(wire.type) || !wire.id.startsWith('carry.' + selected.turn + '.'))) {
    throw new Error('Invalid historical frame');
  }
  validate(validator, carried);
  if (selected.turn === number - 1) return { number, wires: carried, ...selection };

  const view = new Circuit().makeWire('session.history_view', 'session.history_view', {
    source_turn: selected.turn, current_turn: number, input: carried.map(wire => wire.id),
  }, { input: 'ref' });
  validate(validator, [view], carried);
  return { number, wires: [...carried, view], ...selection };
}
