import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';
import { normalizeLabel } from '../../knowledge/src/label.mjs';

export function checkTerminalConstituent(inputs, query) {
  const turn = inputs.find(wire => wire.id === attrFirst(query, 'turn'));
  const boundary = inputs.find(wire => wire.id === attrFirst(query, 'boundary'));
  const text = attrFirst(turn, 'text');
  const start = Number(attrFirst(boundary, 'start'));
  const end = Number(attrFirst(boundary, 'end'));
  const expected = normalizeLabel(attrFirst(query, 'text', ''));
  const validBoundary = turn?.type === 'turn.input' && typeof text === 'string'
    && boundary?.type === 'turn.lexical_span' && attrFirst(boundary, 'turn') === turn.id
    && Number.isSafeInteger(start) && Number.isSafeInteger(end)
    && start >= 0 && end > start && end <= text.length
    && text.slice(start, end) === attrFirst(boundary, 'text');
  const tail = validBoundary ? text.slice(end) : '';
  const status = validBoundary && expected && normalizeLabel(tail) === expected ? 'matched' : 'unverified';
  return { add: [new Circuit().makeWire(query.id + '.check', 'sem.terminal_constituent_check', {
    query: query.id, status,
  }, { query: 'ref' })] };
}
