import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { scanSource } from '../src/source-scan.mjs';

const circuit = new Circuit();
const [defaultPolicy] = parseSop(readFileSync(new URL('../../../knowledge/preferences/defaults/source-scan.sop', import.meta.url), 'utf8'));
const validator = new SchemaValidator([
  '../../../knowledge/schema/execution/tools.sop',
  '../../../knowledge/schema/execution/source-scan.sop',
  '../../../knowledge/schema/syntax/lexical-span.sop',
  '../../../knowledge/schema/syntax/source-envelope.sop',
  '../../../../soplang-nlu/schemas/syntax/schema.sop',
].map(path => fileURLToPath(new URL(path, import.meta.url))));
const asString = value => writeVal(value, 'string');
const ref = value => writeVal(value, 'ref');

function fixture(text, { policy = defaultPolicy, syntax = '', passage, extra = [] } = {}) {
  const [turn] = parseSop('@turn turn.input text=' + asString(text));
  const inputs = [turn, policy, ...parseSop(syntax), ...lexicalSpans(turn.id, text, syntax), ...extra];
  if (passage) inputs.push(passage);
  const query = circuit.makeWire('scan', 'tool.scan_source', {
    turn: turn.id, policy: policy.id, passage: passage?.id, input: inputs.map(wire => wire.id),
  }, { turn: 'ref', policy: 'ref', passage: 'ref', input: 'ref' });
  return { inputs, query };
}

function evaluate(text, options) {
  const { inputs, query } = fixture(text, options);
  const output = scanSource(inputs, query).add;
  const [result] = output;
  const region = output.filter(wire => wire.type === 'source.literal_region');
  const item = output.filter(wire => wire.type === 'source.item');
  const occurrence = output.filter(wire => wire.type === 'source.occurrence');
  for (const [key, wires] of Object.entries({ region, item, occurrence })) {
    assert.deepEqual(attrValues(result, key), wires.map(wire => wire.id));
  }
  const check = validator.validate([query, ...inputs, ...output], { strictUnknownTypes: true });
  assert.deepEqual(check.violations, []);
  assert.equal(attrFirst(result, 'input_text'), text);
  return { result, region, item, occurrence, inputs, query };
}

function inspect(wire, keys) {
  return keys.map(key => attrFirst(wire, key));
}

test('opaque top-level regions and the outside tape reconstruct all original UTF-16 units', () => {
  const text = ' \t🧪Act, “  e\u0301 👩‍🔬?! \r\n” then ""; wait！\u00a0';
  const { result, region, item } = evaluate(text);
  assert.equal(attrFirst(result, 'status'), 'verified');
  assert.deepEqual(region.map(wire => attrFirst(wire, 'text')), ['  e\u0301 👩‍🔬?! \r\n', '']);
  assert.deepEqual(item.map(wire => inspect(wire, ['kind', 'text'])), [
    ['punct', '🧪'], ['word', 'Act'], ['punct', ','], ['literal', undefined], ['word', 'then'],
    ['literal', undefined], ['punct', ';'], ['word', 'wait'], ['punct', '！'],
  ]);
  assert.deepEqual(inspect(item[0], ['index', 'start', 'end', 'gap']), ['0', '2', '4', ' \t']);
  const byId = new Map(region.map(wire => [wire.id, wire]));
  const reconstructed = item.map(wire => {
    const [kind, start, end, gap, literal, raw] = inspect(wire, ['kind', 'start', 'end', 'gap', 'region', 'text']);
    assert.match(gap, /^\s*$/u);
    if (kind !== 'literal') {
      assert.equal(text.slice(Number(start), Number(end)), raw);
      return gap + raw;
    }
    const fields = inspect(byId.get(literal), ['container_start', 'container_end', 'start', 'end', 'text']);
    assert.deepEqual(fields.slice(0, 2), [start, end]);
    assert.equal(text.slice(Number(fields[2]), Number(fields[3])), fields[4]);
    return gap + text.slice(Number(start), Number(end));
  }).join('') + attrFirst(result, 'trailing_gap');
  assert.equal(reconstructed, text);
});

test('empty, punctuation-only, and whole-command literals require no nominal or outside word', () => {
  for (const [text, expected] of [['""', ''], ['“?! ”', '?! '], ['“Count \"all\".”', 'Count "all".']]) {
    const { result, region, item, occurrence } = evaluate(text);
    assert.equal(attrFirst(result, 'status'), 'verified');
    assert.deepEqual(region.map(wire => attrFirst(wire, 'text')), [expected]);
    assert.deepEqual(item.map(wire => attrFirst(wire, 'kind')), ['literal']);
    assert.deepEqual(occurrence, []);
  }
  const { region } = evaluate('"same" "same"');
  assert.equal(attrFirst(region[0], 'text'), attrFirst(region[1], 'text'));
  assert.notEqual(attrFirst(region[0], 'container_start'), attrFirst(region[1], 'container_start'));
});

test('declared delimiter nesting and escape protect raw text without unescaping', () => {
  const body = 'a \\"b\\" “c” «d» \\q';
  const { result, region } = evaluate('Read "' + body + '"');
  assert.equal(attrFirst(result, 'status'), 'verified');
  assert.deepEqual(region.map(wire => attrFirst(wire, 'text')), [body]);
  const policy = { ...defaultPolicy, attrs: { ...defaultPolicy.attrs, escape: [] } };
  assert.equal(attrFirst(evaluate('Read "a \\" b"', { policy }).result, 'status'), 'invalid');
  const custom = parseSop('@policy source.delimiter_policy open="📖" close="📕" max_depth=1 whitespace=ecmascript')[0];
  const customScan = evaluate('Read 📖a📕', { policy: custom });
  assert.deepEqual(inspect(customScan.region[0], ['container_start', 'start', 'end', 'container_end']),
    ['5', '7', '8', '10']);
  assert.equal(attrFirst(evaluate('📖📖x📕📕', { policy: custom }).result, 'reason'), 'nesting');
});

test('malformed and unsupported delimiters leave no partial verified region or tape', () => {
  for (const [text, reason] of [
    ['Read "valid" “a "crossing” tail"', 'mismatched_delimiter'],
    ['Read "valid" ”', 'mismatched_delimiter'],
    ['Read "valid" "truncated', 'unclosed_delimiter'],
    ['Read "valid" «unsupported»', 'unsupported_delimiter'],
    ['Read 「unsupported」', 'unsupported_delimiter'],
    ["Read 'unsupported'", 'unsupported_delimiter'],
  ]) {
    const { result, region, item, occurrence } = evaluate(text);
    assert.deepEqual(inspect(result, ['status', 'reason', 'trailing_gap']), ['invalid', reason, undefined]);
    assert.deepEqual([...region, ...item, ...occurrence], []);
  }
  assert.equal(attrFirst(evaluate("We don't need quotes, and we can’t invent any.").result, 'status'), 'plain');
});

test('original lexical tuples are snapshotted with ordered source values and source scope', () => {
  const text = 'Inspect “Reply” then before wait.';
  const syntax = [
    '@outer syntax.clause form=imperative verb="Inspect"',
    '@inner syntax.clause form=imperative verb="Reply"',
    '@suffix syntax.clause form=imperative modifier="then" modifier="before" verb="wait"',
  ].join('\n');
  const original = evaluate(text, { syntax });
  const { result, region, item, occurrence, inputs, query } = original;
  const spans = inputs.filter(wire => wire.type === 'turn.lexical_span');
  assert.equal(spans.length, 5);
  assert.deepEqual(occurrence.map(wire => attrFirst(wire, 'scope')), ['outside', 'literal', 'outside', 'outside', 'outside']);
  assert.equal(attrFirst(occurrence[1], 'region'), region[0].id);
  assert.deepEqual(attrValues(occurrence[2], 'owner_value'), ['then', 'before']);
  for (const [index, span] of spans.entries()) {
    const snapshot = occurrence[index];
    assert.equal(attrFirst(snapshot, 'origin'), span.id);
    for (const [key, values] of Object.entries(span.attrs)) assert.deepEqual(snapshot.attrs[key], values);
  }
  const owner = inputs.find(wire => wire.id === 'suffix');
  owner.attrs.modifier.reverse();
  spans[1].attrs.first[0] = '0';
  const output = scanSource(inputs, { ...query, id: 'recheck' }).add;
  assert.equal(attrFirst(output[0], 'status'), 'verified');
  assert.deepEqual(output.filter(wire => wire.type === 'source.item')
    .map(wire => inspect(wire, ['kind', 'start', 'end', 'text', 'gap'])),
    item.map(wire => inspect(wire, ['kind', 'start', 'end', 'text', 'gap'])));
  const next = output.filter(wire => wire.type === 'source.occurrence');
  assert.deepEqual(next.map(wire => attrFirst(wire, 'scope')),
    ['outside', 'unverified', 'unverified', 'unverified', 'outside']);
  assert.deepEqual(attrValues(next[2], 'owner_value'), ['before', 'then']);
  assert.deepEqual(attrValues(occurrence[2], 'owner_value'), ['then', 'before']);
  assert.equal(attrFirst(occurrence[1], 'first'), '1');
  inputs[0].attrs.text[0] = asString('Inspect “Stop” then before wait.');
  const changed = scanSource(inputs, { ...query, id: 'changed' }).add;
  assert.equal(attrFirst(changed[0], 'input_text'), 'Inspect “Stop” then before wait.');
  assert.equal(attrFirst(result, 'input_text'), text);
  assert.equal(attrFirst(region[0], 'text'), 'Reply');
  assert.equal(attrFirst(changed.find(wire => wire.type === 'source.literal_region'), 'text'), 'Stop');
});

test('lexical runs and exact owner punctuation crossing a delimiter cannot become outside scope', () => {
  const text = 'Inspect “Reply” then wait.';
  const crossesWords = evaluate(text, {
    syntax: '@outer syntax.clause form=imperative verb="Inspect Reply"\n@tail syntax.clause form=imperative verb="wait" modifier="then"',
  });
  const crossesPunctuation = evaluate(text, {
    syntax: '@outer syntax.clause form=imperative verb="Inspect “"\n@inner syntax.clause form=imperative verb="Reply"\n@tail syntax.clause form=imperative verb="wait" modifier="then"',
  });
  for (const { occurrence } of [crossesWords, crossesPunctuation]) {
    assert.equal(attrFirst(occurrence[0], 'scope'), 'crossing');
    assert.equal(attrFirst(occurrence[0], 'region'), undefined);
    assert.equal(attrFirst(occurrence.at(-1), 'scope'), 'outside');
  }
});

test('native execution checks inventory membership, order and duplicate IDs', () => {
  const { inputs, query } = fixture('Read "sample"');
  const duplicate = { ...query, attrs: { ...query.attrs, input: [...query.attrs.input, ref(inputs[0].id)] } };
  const unselected = { ...inputs[0], id: 'extra' };
  const wrongType = { ...query, attrs: { ...query.attrs, input: [...query.attrs.input, ref(unselected.id)] } };
  for (const [operands, instruction] of [
    [inputs.slice(0, 1), query], [[...inputs].reverse(), query], [[...inputs, inputs[0]], duplicate],
    [[...inputs, unselected], wrongType],
  ]) {
    const output = scanSource(operands, instruction).add;
    assert.equal(output.length, 1);
    assert.deepEqual(inspect(output[0], ['status', 'reason']), ['invalid', 'inventory']);
  }
});

test('plain and supplied-passage turns emit only the original-input result', () => {
  const plain = evaluate('What is 52 plus 7?');
  assert.equal(attrFirst(plain.result, 'status'), 'plain');
  assert.deepEqual([...plain.region, ...plain.item, ...plain.occurrence], []);
  const text = 'Read:\n"unclosed passage';
  const [passage] = parseSop('@passage turn.passage turn=$turn boundary="line" directive_end=5 start=6 end='
    + text.length + ' text=' + asString(text.slice(6)));
  const excluded = evaluate(text, { passage });
  assert.deepEqual(inspect(excluded.result, ['status', 'reason']), ['excluded', 'supplied_passage']);
  assert.deepEqual([...excluded.region, ...excluded.item, ...excluded.occurrence], []);
});

test('independent text, region, outside atom, occurrence and owner limits are exact', () => {
  const [owner] = parseSop('@owner syntax.clause form=imperative verb="X"');
  const [span] = lexicalSpans('turn', 'X ""', '@owner syntax.clause form=imperative verb="X"');
  const inventory = (size, wire) => Array.from({ length: size }, (_, index) => ({ ...wire, id: wire.id + '.' + index }));
  for (const [limit, under, over, options, overOptions] of [
    ['text', '"' + 'a'.repeat(15998) + '"', '"' + 'a'.repeat(15999) + '"'],
    ['regions', '"" '.repeat(64), '"" '.repeat(65)],
    ['outside_atoms', 'X '.repeat(512) + '""', 'X '.repeat(513) + '""'],
    ['input_inventory', 'X ""', 'X ""',
      { extra: [owner, ...inventory(512, span)] }, { extra: [owner, ...inventory(513, span)] }],
    ['input_inventory', '""', '""', { extra: inventory(512, owner) }, { extra: inventory(513, owner) }],
  ]) {
    assert.equal(attrFirst(evaluate(under, options).result, 'status'), 'verified', limit);
    const bounded = evaluate(over, overOptions);
    assert.deepEqual(inspect(bounded.result, ['status', 'reason']), ['limit', limit]);
    assert.deepEqual([...bounded.region, ...bounded.item, ...bounded.occurrence], []);
  }
});
