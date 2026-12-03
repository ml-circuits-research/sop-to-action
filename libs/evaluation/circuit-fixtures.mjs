// Mechanical constructors for authored fixture circuits.
import { readFileSync } from 'node:fs';
import { formatSop, parseSop } from '../kernel/src/sop.mjs';

export const q = JSON.stringify;
export const ref = id => '$' + id;
export const sop = (...parts) => parts.flat(Infinity).filter(Boolean).join('\n');
export const rawWire = (id, type, fields = {}) => ({
  id, type, attrs: Object.fromEntries(Object.entries(fields)
    .filter(([, value]) => value !== undefined && (!Array.isArray(value) || value.length))
    .map(([slot, value]) => [slot, [value].flat().map(String)])),
});
export const wire = (id, type, fields) => formatSop([rawWire(id, type, fields)]);
export const allRefs = items => items.map(({ id }) => ref(id));
export const turnText = text => wire('turn', 'turn.input', { text: q(text) });
export const defaults = file => readFileSync(new URL(`../../knowledge/preferences/defaults/${file}.sop`, import.meta.url), 'utf8');
export const receipt = (id, scope, operation, writes) =>
  wire('receipt.' + id, 'exec.receipt', { scope, operation, activation: id, writes });
export const omit = (object, ...keys) => Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key)));

export function fixtureCollection() {
  const cases = [];
  function add(stage, family, name, { input, context, expected = '', exact = false, absent, ...metadata }) {
    cases.push({
      id: `${stage}/${family}/${name}`, stage, family, input, context,
      origin: `independent contract fixture: ${family}`,
      variants: [{ mode: exact ? 'exact' : 'pattern', expected, absent }], ...metadata,
    });
  }
  return { cases, add };
}

export function alter(input, id, fields) {
  return formatSop(parseSop(input).map(wire => wire.id === id
    ? { ...wire, attrs: { ...omit(wire.attrs, ...Object.keys(fields)), ...rawWire(id, wire.type, fields).attrs } }
    : wire));
}

export function remove(input, ...ids) {
  return formatSop(parseSop(input).filter(wire => !ids.includes(wire.id)));
}

export function passage(text, header, boundary = 'nlu.envelope.reshape', id = 'passage') {
  return wire(id, 'turn.passage', {
    turn: '$turn', boundary: q(boundary), directive_end: header.length, start: header.length + 2,
    end: header.length + 2 + text.length, text: q(text),
  });
}

export function span(id, { owner, field, occurrence = 1, first, last = first, start, end, text, ...additional }) {
  return rawWire(id, 'turn.lexical_span', {
    turn: '$turn', source: ref(owner), field, occurrence, first, last, start, end, text: q(text), ...additional,
  });
}
