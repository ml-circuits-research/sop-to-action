import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst, attrValues, parseSop, writeVal } from '../src/core/sop.mjs';
import { lexicalSpans } from '../src/nlu/lexical-spans.mjs';
import { verifyActionLayout } from '../src/runtime/action-layout.mjs';

const c = new Circuit();
const defaultLayout = parseSop(readFileSync(new URL('../knowledge/preferences/defaults/action-layout.sop', import.meta.url), 'utf8'))[0];
const framing = parseSop(readFileSync(new URL('../knowledge/preferences/defaults/answer-projection.sop', import.meta.url), 'utf8'))[0];
const edit = (wire, attrs) => ({ ...wire, attrs: { ...wire.attrs, ...attrs } });
const ref = value => writeVal(value, 'ref');
const str = value => writeVal(value, 'string');

function fixture({
  text = 'Move -17 through 52.', verb = 'Move', marker = 'through',
  left = '-17', right = '52', codec = 'field', format = false, policy = defaultLayout,
} = {}) {
  const grammar = [
    '@action syntax.clause form=imperative verb=' + JSON.stringify(verb) + ' complement=$left',
    '@left syntax.nominal head=' + JSON.stringify(left),
    '@edge syntax.relation from=$action to=$right marker=' + JSON.stringify(marker),
    '@right syntax.nominal head=' + JSON.stringify(right),
    ...(format ? [
      '@format syntax.clause form=imperative verb="Reply"',
      '@with syntax.relation from=$format to=$form marker="with"',
      '@form syntax.nominal dependent="one" head="word"',
    ] : []),
  ].join('\n');
  const syntax = parseSop(grammar);
  const spans = lexicalSpans('turn', text, grammar);
  const span = owner => {
    const selected = spans.find(wire => attrFirst(wire, 'source') === owner);
    assert.ok(selected, 'Test requires actual lexical alignment for ' + owner);
    return selected;
  };
  const turn = c.makeWire('turn', 'turn.input', { text }, { text: 'string' });
  const descriptor = (id, owner, role) => c.makeWire(id, 'tool.action_argument_source', {
    role, owner, codec, anchor: span(owner).id,
  }, { role: 'ref', owner: 'ref', anchor: 'ref' });
  const sources = [descriptor('second', 'right', 'role.secondary'), descriptor('first', 'left', 'role.primary')];
  const header = [span('action'), span('edge')];
  let region;
  if (format) {
    const boundary = span('format');
    const split = Number(attrFirst(boundary, 'start'));
    const tail = spans.filter(wire => Number(attrFirst(wire, 'start')) >= split)
      .sort((a, b) => Number(attrFirst(a, 'start')) - Number(attrFirst(b, 'start')));
    region = c.makeWire('region', 'tool.request_region', {
      turn: turn.id, owner: 'format', boundary: boundary.id, policy: framing.id, split, side: 'before',
      boundary_token: 'Reply', tail: tail.map(wire => wire.id),
      input: [turn.id, 'format', framing.id, ...tail.map(wire => wire.id)],
    }, { turn: 'ref', owner: 'ref', boundary: 'ref', policy: 'ref', boundary_token: 'string', tail: 'ref', input: 'ref' });
  }
  const ids = new Set([turn.id, policy.id, ...sources.map(wire => wire.id), ...header.map(wire => wire.id),
    ...header.map(wire => attrFirst(wire, 'source')), span('left').id, span('right').id, 'left', 'right',
    ...(region ? [region.id, ...attrValues(region, 'input')] : [])]);
  const roles = parseSop('@role.primary sem.action_role_spec\n@role.secondary sem.action_role_spec');
  const inputs = [turn, policy, ...sources, ...syntax, ...spans, ...(region ? [region, framing] : [])]
    .filter(wire => ids.has(wire.id)).concat(roles);
  const query = c.makeWire('verify', 'tool.verify_action_layout', {
    turn: turn.id, action: 'action', policy: policy.id, header: header.map(wire => wire.id),
    argument: sources.map(wire => wire.id), region_query: region?.id, input: inputs.map(wire => wire.id),
  }, { turn: 'ref', action: 'ref', policy: 'ref', header: 'ref', argument: 'ref', region_query: 'ref', input: 'ref' });
  return { inputs, query, span, turn, region, sources };
}

function evaluate(f, query = f.query, inputs = f.inputs) {
  const [layout, ...values] = verifyActionLayout(inputs, query).add;
  assert.deepEqual(attrValues(layout, 'value'), values.map(wire => wire.id));
  return { status: attrFirst(layout, 'status'), layout, values };
}

const inspect = wire => ['role', 'owner', 'start', 'end', 'text', 'container_start', 'container_end']
  .map(key => attrFirst(wire, key));

test('original field punctuation and role order are preserved independently of geometric order', () => {
  const f = fixture();
  assert.equal(attrFirst(f.span('left'), 'text'), '17');
  const { status, values } = evaluate(f);
  assert.equal(status, 'verified');
  assert.deepEqual(values.map(inspect), [
    ['role.secondary', 'right', '17', '19', '52', '17', '19'],
    ['role.primary', 'left', '5', '8', '-17', '5', '8'],
  ]);
  assert.ok(values.every(wire => attrFirst(wire, 'layout') === 'verify.result' && attrFirst(wire, 'turn') === 'turn'));
  const lostSign = f.inputs.map(wire => wire.id === 'left' ? edit(wire, { head: [str('17')] }) : wire);
  assert.equal(evaluate(f, f.query, lostSign).status, 'invalid');
});

test('exact quote interiors retain leading spaces, Unicode, punctuation, and mentioned action words', () => {
  const text = 'Apply “Reply 👩‍🔬!” to "  Reply, Café 👩‍🔬?  ".';
  const f = fixture({
    text, verb: 'Apply', marker: 'to', left: 'Reply 👩‍🔬', right: 'Reply, Café 👩‍🔬', codec: 'quoted',
  });
  const { status, values } = evaluate(f);
  assert.equal(status, 'verified');
  assert.deepEqual(values.map(wire => attrFirst(wire, 'text')), ['  Reply, Café 👩‍🔬?  ', 'Reply 👩‍🔬!']);
  const [right, left] = values;
  assert.deepEqual([attrFirst(left, 'start'), attrFirst(left, 'end')], ['7', '19']);
  assert.deepEqual([attrFirst(right, 'container_start'), attrFirst(right, 'container_end')], ['24', '48']);
  for (const value of values) {
    const start = Number(attrFirst(value, 'start'));
    const end = Number(attrFirst(value, 'end'));
    assert.equal(text.slice(start, end), attrFirst(value, 'text'));
  }
});

test('whole-command quotation, ambiguous containers, and unaccounted instructions cannot close a layout', () => {
  for (const text of [
    '“Apply "A" to "B".”', 'Apply "A” to "B".', 'Apply “"A"” to "B".',
    'Apply "A" to "B". Then wait.', 'Apply "A" to "B"?!', 'Apply "A" to "B",',
  ]) {
    // This bypasses the unrelated parser requirement only for the extra
    // instruction. The original lexical witness remains an exact prefix.
    const probe = text.includes('Then') ? text.slice(0, text.indexOf(' Then')) : text;
    const f = fixture({ text: probe, verb: 'Apply', marker: 'to', left: 'A', right: 'B', codec: 'quoted' });
    const input = f.inputs.map(wire => wire.id === 'turn' ? edit(wire, { text: [str(text)] }) : wire);
    assert.equal(evaluate(f, f.query, input).status, 'invalid', text);
  }
});

test('exact inventories and field occurrences reject duplicate or forged typed source evidence', () => {
  const f = fixture({ text: 'Move 42 through 42.', left: '42', right: '42' });
  assert.equal(evaluate(f).status, 'verified');
  const foreign = f.span('right');
  const duplicateRole = edit(f.sources[0], { role: [ref('role.primary')] });
  const reusedField = edit(foreign, { source: [ref('left')] });
  for (const replacement of [
    reusedField, edit(foreign, { text: [str('41')] }), edit(foreign, { start: [writeVal(17)] }),
    edit(foreign, { turn: [ref('other-turn')] }), duplicateRole,
    edit(f.inputs.find(wire => wire.id === 'right'), { head: '42' }),
    edit(f.inputs.find(wire => wire.id === 'right'), { head: [writeVal(42)] }),
  ]) {
    const input = f.inputs.map(wire => wire.id === replacement.id ? replacement : wire);
    assert.equal(evaluate(f, f.query, input).status, 'invalid', replacement.id);
  }
  assert.equal(evaluate(f, f.query, f.inputs.filter(wire => wire.id !== foreign.id)).status, 'invalid');
  const extra = parseSop('@other syntax.nominal head="42"')[0];
  const tooMany = edit(f.query, { input: [...f.query.attrs.input, ref(extra.id)] });
  assert.equal(evaluate(f, tooMany, [...f.inputs, extra]).status, 'invalid');
});

test('optional formatting recomputes exactly the original zero-based content prefix', () => {
  const f = fixture({ text: 'Move -17 through 52. Reply with one word.', format: true });
  const { status, layout, values } = evaluate(f);
  assert.equal(status, 'verified');
  assert.equal(attrFirst(layout, 'region_query'), 'region');
  assert.deepEqual(values.map(value => attrFirst(value, 'text')), ['52', '-17']);
  assert.ok(values.every(value => attrFirst(value, 'region_query') === 'region'));
  for (const slots of [
    { split: [writeVal(Number(attrFirst(f.region, 'split')) - 1)] }, { side: [writeVal('after')] },
    { owner: [ref('action')] }, { boundary_token: [str('reply')] },
    { tail: ref(f.span('format').id) }, { boundary_token: ['"'] },
  ]) {
    const input = f.inputs.map(wire => wire.id === 'region' ? edit(wire, slots) : wire);
    assert.equal(evaluate(f, f.query, input).status, 'invalid');
  }
  const upstream = new Set(['region', ...attrValues(f.region, 'input').filter(id => id !== 'turn')]);
  const noRegion = edit(f.query, {
    region_query: [], input: f.query.attrs.input.filter(token => !upstream.has(token.slice(1))),
  });
  assert.equal(evaluate(f, noRegion, f.inputs.filter(wire => !upstream.has(wire.id))).status, 'invalid');
});

test('the source grammar, rather than native behavior, declares which punctuation fills gaps', () => {
  const text = 'Move -17; through 52.';
  assert.equal(evaluate(fixture({ text })).status, 'invalid');
  const policy = edit(defaultLayout, { gap: [str(';')] });
  const valid = evaluate(fixture({ text, policy }));
  assert.equal(valid.status, 'verified');
  assert.deepEqual(valid.values.map(wire => attrFirst(wire, 'text')), ['52', '-17']);
});

test('a declared field argument may preserve a complete multi-owner constituent', () => {
  const text = 'Blend seed via: mink and tern.';
  const grammar = [
    '@action syntax.clause form=imperative verb="Blend" complement=$seed',
    '@seed syntax.nominal head="seed"',
    '@marker syntax.relation from=$action to=$group marker="via"',
    '@mink syntax.nominal head="mink"',
    '@group syntax.coordination conjunction="and" conjunct=$mink conjunct=$tern',
    '@tern syntax.nominal head="tern"',
  ].join('\n');
  const syntax = parseSop(grammar);
  const spans = lexicalSpans('turn', text, grammar);
  const span = owner => spans.find(wire => attrFirst(wire, 'source') === owner).id;
  const turn = c.makeWire('turn', 'turn.input', { text }, { text: 'string' });
  const [firstRole, secondRole] = parseSop('@role.seed sem.action_role_spec\n@role.group sem.action_role_spec');
  const first = c.makeWire('first', 'tool.action_argument_source', {
    owner: 'seed', role: firstRole.id, codec: 'field', anchor: span('seed'),
  }, { owner: 'ref', role: 'ref', anchor: 'ref' });
  const second = c.makeWire('second', 'tool.action_argument_source', {
    owner: 'group', role: secondRole.id, codec: 'field', anchor: ['mink', 'group', 'tern'].map(span),
  }, { owner: 'ref', role: 'ref', anchor: 'ref' });
  const inputs = [turn, defaultLayout, ...syntax, ...spans, first, second, firstRole, secondRole];
  const query = c.makeWire('verify', 'tool.verify_action_layout', {
    turn: turn.id, action: 'action', policy: defaultLayout.id, header: ['action', 'marker'].map(span),
    argument: [first.id, second.id], input: inputs.map(wire => wire.id),
  }, { turn: 'ref', action: 'ref', policy: 'ref', header: 'ref', argument: 'ref', input: 'ref' });
  const result = evaluate({ inputs, query });
  assert.equal(result.status, 'verified');
  assert.equal(attrFirst(result.values[1], 'text'), 'mink and tern');
  assert.deepEqual(attrValues(result.values[1], 'anchor'), ['mink', 'group', 'tern'].map(span));
  const partial = inputs.map(wire => wire.id === second.id ? edit(wire, { anchor: [ref(span('group')), ref(span('tern'))] }) : wire);
  const reduced = partial.filter(wire => !['mink', span('mink')].includes(wire.id));
  const matching = edit(query, { input: reduced.map(wire => ref(wire.id)) });
  assert.equal(evaluate({ query: matching, inputs: reduced }).status, 'invalid');
});

test('source and operand limits refuse without emitting partial values', () => {
  const f = fixture();
  const expanded = f.inputs.map(wire => wire.id === 'turn'
    ? edit(wire, { text: [str(attrFirst(wire, 'text') + ' '.repeat(16000))] }) : wire);
  assert.deepEqual(evaluate(f, f.query, expanded).values, []);
  assert.equal(evaluate(f, f.query, expanded).status, 'limit');
  const flooded = f.inputs.concat(Array.from({ length: 256 }, (_, index) =>
    c.makeWire('other.' + index, 'syntax.nominal', { head: 'X' }, { head: 'string' })));
  assert.equal(evaluate(f, f.query, flooded).status, 'limit');
});
