import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst, formatSop, parseSop, readVal } from '../../../kernel/src/sop.mjs';

const existing = JSON.parse(readFileSync(new URL('../edit-quantity-transfer/panel.json', import.meta.url), 'utf8'));
const inputs = existing.cases.filter(({ id }) => id.endsWith('/fewer'));
const axes = [['word', 'words'], ['sentence', 'sentences'], ['paragraph', 'paragraphs'], ['character', 'characters']];
const cases = [];

function wireAt(wires, id) {
  const match = wires.find(wire => wire.id === id);
  if (!match) throw new Error('Missing saved wire ' + id);
  return match;
}

function set(wire, slot, value) {
  wire.attrs[slot] = [String(value)];
}
function setText(wire, slot, value) {
  set(wire, slot, JSON.stringify(value));
}

// Update exact source intervals and dependent source-backed wires together.
// These are transformations of existing typed circuits, not new reader outputs.
function replaceSurface(wires, span, spelling) {
  const turn = wireAt(wires, 'turn');
  const source = attrFirst(turn, 'text');
  const start = Number(attrFirst(span, 'start'));
  const end = Number(attrFirst(span, 'end'));
  const delta = spelling.length - (end - start);
  setText(turn, 'text', source.slice(0, start) + spelling + source.slice(end));
  for (const wire of wires) {
    if (wire === span) continue;
    const positions = wire.type === 'turn.lexical_span' ? ['start', 'last_start', 'end']
      : wire.type === 'turn.passage' ? ['directive_end', 'start', 'end'] : [];
    for (const position of positions) {
      const point = Number(attrFirst(wire, position));
      if (point >= end) set(wire, position, point + delta);
    }
  }
  const owner = wireAt(wires, attrFirst(span, 'source'));
  setText(owner, attrFirst(span, 'field'), spelling);
  set(span, 'end', start + spelling.length);
  setText(span, 'text', spelling);
}

function insertBeforeDegree(wires, inserted) {
  const degree = wireAt(wires, 'span.degree');
  const turn = wireAt(wires, 'turn');
  const raw = attrFirst(turn, 'text');
  const threshold = Number(attrFirst(degree, 'start'));
  setText(turn, 'text', raw.slice(0, threshold) + inserted + raw.slice(threshold));
  for (const wire of wires) {
    const positions = wire.type === 'turn.lexical_span' ? ['start', 'last_start', 'end']
      : wire.type === 'turn.passage' ? ['directive_end', 'start', 'end'] : [];
    for (const position of positions) {
      const point = Number(attrFirst(wire, position));
      if (point >= threshold) set(wire, position, point + inserted.length);
    }
  }
}

function add(source, variant, edit, oracle = null, group = 'control') {
  const wires = parseSop(source.input);
  edit(wires);
  cases.push({
    id: source.family + '/' + variant, family: source.family, source: source.id,
    group, input: formatSop(wires), expected: oracle,
  });
}

for (const source of inputs) {
  for (const [unit, spelling] of axes) {
    for (const [direction, token] of [['decrease', 'fewer'], ['increase', 'more']]) {
      add(source, unit + '-' + direction, wires => {
        replaceSurface(wires, wireAt(wires, 'span.degree'), token);
        replaceSurface(wires, wireAt(wires, 'span.unit'), spelling);
      }, { ...source.expected, target_span: 'span.target', direction, unit }, 'matrix');
    }
  }
}

add(inputs[0], 'less-characters', wires => {
  replaceSurface(wires, wireAt(wires, 'span.degree'), 'less');
  replaceSurface(wires, wireAt(wires, 'span.unit'), 'characters');
}, { ...inputs[0].expected, target_span: 'span.target', unit: 'character' }, 'lexical-variant');

add(inputs[1], 'unknown-axis-tokens', wires => replaceSurface(wires, wireAt(wires, 'span.unit'), 'tokens'));
add(inputs[2], 'number-not-comparative', wires => replaceSurface(wires, wireAt(wires, 'span.degree'), 'four'));
add(inputs[1], 'ambiguous-negative-degree', wires => insertBeforeDegree(wires, 'no '));
add(inputs[0], 'modifier-on-unowned-operand', wires => set(wireAt(wires, 'relation'), 'from', '$target'));
add(inputs[2], 'wrong-marker', wires => replaceSurface(wires, wireAt(wires, 'span.marker'), 'for'));
add(inputs[3], 'contradictory-source-slice', wires => {
  const passage = wireAt(wires, 'passage');
  const body = attrFirst(passage, 'text');
  setText(passage, 'text', (body[0] === 'X' ? 'Y' : 'X') + body.slice(1));
});
add(inputs[2], 'missing-unit-witness', wires => wires.splice(wires.findIndex(wire => wire.id === 'span.unit'), 1));
add(inputs[0], 'competing-quantities', wires => {
  const body = wireAt(wires, 'passage');
  const boundary = Number(attrFirst(body, 'directive_end'));
  const turn = wireAt(wires, 'turn');
  const text = attrFirst(turn, 'text');
  const suffix = ' in more paragraphs';
  setText(turn, 'text', text.slice(0, boundary) + suffix + text.slice(boundary));
  for (const field of ['directive_end', 'start', 'end']) {
    set(body, field, Number(attrFirst(body, field)) + suffix.length);
  }
  wires.push(...parseSop(
    '@other syntax.nominal dependent="more" head="paragraphs"\n@other.link syntax.relation from=$action to=$other marker="in"',
  ));
  const last = Number(attrFirst(wireAt(wires, 'span.unit'), 'last'));
  const tokens = [['other.link', 'marker', 'in', 1], ['other', 'dependent', 'more', 4],
    ['other', 'head', 'paragraphs', 9]];
  for (const [i, [owner, field, token, offset]] of tokens.entries()) {
    const point = boundary + offset;
    const order = last + i + 1;
    wires.push(...parseSop('@other.span.' + i + ' turn.lexical_span turn=$turn source=$'
      + owner + ' field=' + field + ' occurrence=1 first=' + order + ' last=' + order
      + ' start=' + point + ' last_start=' + point + ' end=' + (point + token.length) + ' text=' + JSON.stringify(token)));
  }
});
add(inputs[0], 'missing-source-witness', wires => wires.splice(wires.findIndex(wire => wire.id === 'passage'), 1));
add(inputs[3], 'quantity-witnesses-in-body', wires => {
  const turn = wireAt(wires, 'turn');
  const body = wireAt(wires, 'passage');
  const full = attrFirst(turn, 'text');
  const header = full.slice(0, Number(attrFirst(body, 'directive_end')));
  const boundary = header.indexOf(' in fewer words');
  if (boundary < 0) throw new Error('Saved comparative missing');
  const payload = attrFirst(body, 'text');
  const text = header.slice(0, boundary) + '\n' + payload;
  setText(turn, 'text', text);
  set(body, 'directive_end', boundary);
  set(body, 'start', boundary + 1);
  set(body, 'end', text.length);
  const start = text.indexOf('in fewer words', boundary + 1);
  if (start < 0) throw new Error('Saved body has no matching words');
  for (const [id, offset] of [['marker', 0], ['degree', 3], ['unit', 9]]) {
    const witness = wireAt(wires, 'span.' + id);
    const point = start + offset;
    set(witness, 'start', point);
    set(witness, 'last_start', point);
    set(witness, 'end', point + attrFirst(witness, 'text').length);
  }
});

function transform(source, variant, rename, reverse) {
  const wires = parseSop(source.input);
  const names = new Map(wires.map(({ id }) => [id, rename ? 'mirror.' + id : id]));
  const remap = value => names.get(value) ?? value;
  for (const wire of wires) {
    wire.id = remap(wire.id);
    for (const [slot, tokens] of Object.entries(wire.attrs)) {
      wire.attrs[slot] = tokens.map(token => {
        const decoded = readVal(token);
        return decoded.kind === 'ref' ? '$' + remap(decoded.v) : token;
      });
    }
  }
  cases.push({
    id: source.id + '/' + variant, family: source.family, source: source.id, group: 'invariance',
    input: formatSop(reverse ? wires.reverse() : wires),
    expected: source.expected ? Object.fromEntries(Object.entries(source.expected).map(([slot, value]) => [slot, remap(value)])) : null,
    invariantOf: source.id,
  });
}

for (const [id, variant, rename, reverse] of [
  ['imperative-deictic/word-increase', 'rename', true, false],
  ['modal-deictic/sentence-decrease', 'reorder', false, true],
  ['explicit-text-operand/paragraph-increase', 'rename-reorder', true, true],
  ['body-collision/character-decrease', 'rename-reorder', true, true],
  ['modal-deictic/ambiguous-negative-degree', 'rename-reorder', true, true],
  ['body-collision/quantity-witnesses-in-body', 'rename-reorder', true, true],
]) {
  const source = cases.find(row => row.id === id);
  if (!source) throw new Error('Missing invariance seed ' + id);
  transform(source, variant, rename, reverse);
}

const digest = createHash('sha256').update(JSON.stringify(cases)).digest('hex');
console.log(JSON.stringify({ digest, seedDigest: existing.digest, cases }, null, 2));
