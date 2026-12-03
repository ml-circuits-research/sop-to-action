import { wordsOf } from '../../../../soplang-nlu/lib/syntax.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, readVal } from '../../kernel/src/sop.mjs';
import { matchesRequestRegion, sliceRequestRegion } from '../../kernel/src/request-region.mjs';

const anchors = ['turn', 'owner', 'span', 'region_query', 'region'];
const fieldName = /^[a-z][a-z0-9_]{0,63}$/u;
const ownerTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);

function offset(wire, key) {
  const raw = attrFirst(wire, key);
  const integer = /^\d+$/u.test(raw ?? '') ? Number(raw) : NaN;
  return Number.isSafeInteger(integer) ? integer : NaN;
}

function refs(wire) {
  return (wire.attrs.input ?? []).map(readVal).map(value => value.kind === 'ref' ? value.v : undefined);
}

function occurrenceBounds(span, turn, owner, text, tokens) {
  if (span?.type !== 'turn.lexical_span' || attrFirst(span, 'turn') !== turn.id
      || attrFirst(span, 'source') !== owner.id) return null;
  const first = offset(span, 'first');
  const last = offset(span, 'last');
  const start = offset(span, 'start');
  const end = offset(span, 'end');
  const slot = attrFirst(span, 'field');
  const ordinal = offset(span, 'occurrence');
  if (!tokens[first] || !tokens[last] || last < first || tokens[first].start !== start
      || tokens[last].end !== end || !fieldName.test(slot ?? '') || !ordinal) return null;
  const bytes = text.slice(start, end);
  if (bytes !== attrFirst(span, 'text') || bytes !== attrValues(owner, slot)[ordinal - 1]) return null;
  return { first, last, start, end };
}

function exactRegion(wires, original, carried) {
  if (carried) return matchesRequestRegion(wires, original, carried) ? carried : undefined;
  return sliceRequestRegion(wires, original).add[0];
}

function project(inputs, query) {
  const invalid = { status: 'invalid' };
  const byId = new Map(inputs.map(wire => [wire.id, wire]));
  const get = key => byId.get(attrFirst(query, key));
  const turn = get('turn');
  const owner = get('owner');
  const span = get('span');
  const original = get('region_query');
  const carried = get('region');
  if (turn?.type !== 'turn.input' || !ownerTypes.has(owner?.type) || !span || original?.type !== 'tool.request_region'
      || attrFirst(original, 'turn') !== turn.id || Boolean(attrFirst(query, 'region')) !== Boolean(carried)) {
    return invalid;
  }

  const upstream = refs(original);
  const operands = refs(query);
  if (upstream.length > 104 || operands.length > 108) return { status: 'limit' };
  const required = new Set([turn.id, owner.id, span.id, original.id, ...upstream]);
  if (carried) required.add(carried.id);
  if (required.has(undefined) || new Set(operands).size !== operands.length || inputs.length !== required.size
      || operands.length !== required.size || operands.some(id => !required.has(id) || !byId.has(id))) return invalid;
  const region = exactRegion(upstream.map(id => byId.get(id)), original, carried);
  const state = attrFirst(region, 'status');
  if (state !== 'verified') return state === 'limit' ? { status: 'limit' } : invalid;

  const text = attrFirst(turn, 'text');
  const tokens = wordsOf(text);
  const bounds = occurrenceBounds(span, turn, owner, text, tokens);
  if (!bounds) return invalid;
  const low = offset(region, 'start');
  const high = offset(region, 'end');
  const { first, last, start, end } = bounds;
  if (start >= low && end <= high) return { status: 'verified', start, end, text: text.slice(start, end) };

  // A clipped occurrence retains its original owner and full field evidence.
  // The only legal right cut is the already verified boundary token itself.
  if (attrFirst(original, 'side') !== 'before' || attrFirst(original, 'boundary') !== span.id
      || attrFirst(original, 'owner') !== owner.id || !attrFirst(original, 'boundary_token')
      || start < low || first === last || tokens[last].start !== high || !(start < high && high < end)) return invalid;
  const previous = tokens[last - 1];
  if (attrFirst(span, 'penultimate_end') !== undefined && offset(span, 'penultimate_end') !== previous.end) return invalid;
  const gap = text.slice(previous.end, high);
  const mark = gap.trim();
  const policy = byId.get(attrFirst(original, 'policy'));
  if (!attrValues(policy, 'separator').includes(mark) || !attrValues(policy, 'terminal').includes(mark)) return invalid;
  return { status: 'verified', start, end: previous.end, text: text.slice(start, previous.end), gap };
}

export function projectSurfaceOccurrence(inputs, query) {
  const fields = Object.fromEntries(anchors.map(key => [key, attrFirst(query, key)]));
  const kinds = Object.fromEntries(['query', ...anchors].map(key => [key, 'ref']));
  const result = new Circuit().makeWire(query.id + '.result', 'tool.surface_occurrence_result', {
    query: query.id, ...fields, ...project(inputs, query),
  }, { ...kinds, text: 'string', gap: 'string' });
  return { add: [result] };
}
