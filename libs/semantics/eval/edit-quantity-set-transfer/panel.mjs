import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst, formatSop, parseSop, readVal } from '../../../kernel/src/sop.mjs';

const previous = JSON.parse(readFileSync(new URL('../edit-quantity-multiaxis-transfer/panel.json', import.meta.url)));
const cases = [];
const seeds = previous.cases.filter(row => row.group === 'matrix');
const seed = (family, unit, direction) => seeds.find(row => row.id === family + '/' + unit + '-' + direction);
const byId = (wires, id) => wires.find(wire => wire.id === id);
const set = (wire, slot, value) => { wire.attrs[slot] = [String(value)]; };
const text = (wire, slot, value) => set(wire, slot, JSON.stringify(value));
const identity = (unit, direction, number) => ({
  unit, direction, quantity: 'extra.' + number, relation: 'extra.' + number + '.relation',
  marker_span: 'extra.' + number + '.0', degree_span: 'extra.' + number + '.1', unit_span: 'extra.' + number + '.2',
});
const shared = ({ turn, action, target, target_span, passage }) => ({ turn, action, target, target_span, passage });

function addTerm(wires, unit, direction, number, connector = '') {
  const key = 'extra.' + number;
  const passage = byId(wires, 'passage');
  const turn = byId(wires, 'turn');
  const boundary = Number(attrFirst(passage, 'directive_end'));
  const raw = attrFirst(turn, 'text');
  const degree = direction === 'increase' ? 'more' : 'fewer';
  const spelling = unit + 's';
  const suffix = (connector ? ' ' + connector : '') + ' in ' + degree + ' ' + spelling;
  text(turn, 'text', raw.slice(0, boundary) + suffix + raw.slice(boundary));
  for (const slot of ['directive_end', 'start', 'end']) {
    set(passage, slot, Number(attrFirst(passage, slot)) + suffix.length);
  }
  let order = Math.max(...wires.filter(wire => wire.type === 'turn.lexical_span').map(wire => Number(attrFirst(wire, 'last')))) + 1;
  function addSpan(id, owner, field, token, offset) {
    const start = boundary + offset;
    wires.push(...parseSop('@' + id + ' turn.lexical_span turn=$turn source=$' + owner + ' field=' + field
      + ' occurrence=1 first=' + order + ' last=' + order + ' start=' + start + ' last_start=' + start
      + ' end=' + (start + token.length) + ' text=' + JSON.stringify(token)));
    order += 1;
  }
  const relation = key + '.relation';
  wires.push(...parseSop('@' + key + ' syntax.nominal head="' + spelling + '" dependent="' + degree
    + '"\n@' + relation + ' syntax.relation from=$action to=$' + key + ' marker="in"'));
  const shift = connector ? connector.length + 1 : 0;
  if (connector) {
    const previous = number === 1 ? 'relation' : 'extra.' + (number - 1) + '.relation';
    const group = key + '.group';
    wires.push(...parseSop('@' + group + ' syntax.coordination conjunction="' + connector
      + '" conjunct=$' + previous + ' conjunct=$' + relation));
    addSpan(key + '.connective', group, 'conjunction', connector, 1);
  }
  addSpan(key + '.0', relation, 'marker', 'in', shift + 1);
  addSpan(key + '.1', key, 'dependent', degree, shift + 4);
  addSpan(key + '.2', key, 'head', spelling, shift + 5 + degree.length);
  return identity(unit, direction, number);
}

function add(source, name, terms, assess = elements => elements, edit = () => {}) {
  const wires = parseSop(source.input);
  const elements = [source.expected, ...terms.map(([unit, direction, connector], index) =>
    ({ ...shared(source.expected), ...addTerm(wires, unit, direction, index + 1, connector) }))];
  edit(wires);
  cases.push({ id: source.family + '/' + name, family: source.family, source: source.id,
    input: formatSop(wires), expected: assess(elements) });
}

const [rewrite, revise, edit, polish] = ['imperative-deictic', 'modal-deictic', 'explicit-text-operand', 'body-collision'];
const historical = previous.cases.find(row => row.id === rewrite + '/competing-quantities');
const first = seed(rewrite, 'word', 'decrease').expected;
cases.push({ id: rewrite + '/corrected-original', family: rewrite, source: historical.id, input: historical.input,
  expected: [first, { ...shared(first), unit: 'paragraph', direction: 'increase', quantity: 'other',
    relation: 'other.link', marker_span: 'other.span.0', degree_span: 'other.span.1', unit_span: 'other.span.2' }] });

for (const [family, unit, direction, other, change] of [
  [rewrite, 'sentence', 'increase', 'character', 'decrease'],
  [revise, 'word', 'increase', 'paragraph', 'decrease'],
  [edit, 'paragraph', 'increase', 'sentence', 'increase'],
  [polish, 'character', 'decrease', 'sentence', 'decrease'],
]) {
  const source = seed(family, unit, direction);
  add(source, 'single', []);
  add(source, 'sequential-pair', [[other, change]]);
  add(source, 'coordinated-pair', [[other, change, 'and']]);
  add(source, 'repeated-evidence', [[unit, direction]]);
  const opposite = direction === 'increase' ? 'decrease' : 'increase';
  add(source, 'same-axis-conflict', [[unit, opposite]], () => []);
  add(source, 'conflict-beside-independent-axis', [[unit, opposite], [other, change]], elements => elements.slice(2));
}
add(seed(revise, 'word', 'increase'), 'three-independent-axes', [
  ['paragraph', 'decrease'], ['character', 'increase'],
]);
const malformed = seed(edit, 'paragraph', 'increase');
add(malformed, 'unowned-second-relation', [['sentence', 'decrease']], () => [],
  wires => set(byId(wires, 'extra.1.relation'), 'from', '$target'));
add(malformed, 'missing-second-span', [['sentence', 'decrease']], () => [],
  wires => wires.splice(wires.findIndex(wire => wire.id === 'extra.1.2'), 1));
add(malformed, 'different-turn-witness', [['sentence', 'decrease']], () => [], wires => {
  const other = structuredClone(byId(wires, 'turn'));
  other.id = 'turn.foreign';
  wires.push(other);
  set(byId(wires, 'extra.1.2'), 'turn', '$turn.foreign');
});
add(malformed, 'duplicate-span', [['sentence', 'decrease']], () => [], wires => {
  const duplicate = structuredClone(byId(wires, 'extra.1.2'));
  duplicate.id = 'extra.1.duplicate';
  wires.push(duplicate);
});
add(malformed, 'unlicensed-disjunction', [['sentence', 'decrease', 'or']], () => []);
add(malformed, 'wrong-coordination-members', [['sentence', 'decrease', 'and']], () => [], wires => {
  byId(wires, 'extra.1.group').attrs.conjunct = ['$extra.1.relation', '$relation'];
});
const body = previous.cases.find(row => row.id === polish + '/quantity-witnesses-in-body');
cases.push({ ...body, expected: [] });

for (const original of cases.filter(row => ['corrected-original', 'coordinated-pair', 'different-turn-witness']
  .some(suffix => row.id.endsWith('/' + suffix)))) {
  const wires = parseSop(original.input);
  const names = new Map(wires.map(wire => [wire.id, 'mirror.' + wire.id]));
  for (const wire of wires) {
    wire.id = names.get(wire.id);
    for (const [slot, values] of Object.entries(wire.attrs)) {
      wire.attrs[slot] = values.map(value => {
        const token = readVal(value);
        return token.kind === 'ref' && names.has(token.v) ? '$' + names.get(token.v) : value;
      });
    }
  }
  cases.push({ ...original, id: original.id + '/rename-reorder', invariantOf: original.id,
    input: formatSop(wires.reverse()), expected: original.expected.map(proof =>
      Object.fromEntries(Object.entries(proof).map(([slot, value]) => [slot, names.get(value) ?? value]))) });
}
const digest = createHash('sha256').update(JSON.stringify(cases)).digest('hex');
console.log(JSON.stringify({ digest, seedDigest: previous.digest, cases }, null, 2));
