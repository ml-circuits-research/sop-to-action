import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { matchesRequestRegion, sliceRequestRegion, verifyAnswerProjection } from '../src/answer-projection.mjs';

const [regionPolicy] = parseSop(readFileSync(new URL('../../../knowledge/preferences/defaults/request-region.sop', import.meta.url), 'utf8'));
const profiles = parseSop(readFileSync(new URL('../../../knowledge/preferences/defaults/answer-projection.sop', import.meta.url), 'utf8'));
const ref = value => writeVal(value, 'ref');
const quote = value => writeVal(value, 'string');
const change = (wire, fields) => ({ ...wire, attrs: { ...wire.attrs, ...fields } });
const quoteProbe = 'Reverse “café 🧰”. Reply with one word.';
const syntax = [
  '@operation syntax.clause form=imperative verb="Reverse" complement=$text',
  '@text syntax.nominal head="café 🧰"',
  '@reply syntax.clause form=imperative verb="Reply"',
  '@with syntax.relation from=$reply to=$amount marker="with"',
  '@amount syntax.nominal dependent="one" head="word"',
].join('\n');

function region(text, grammar = syntax, keepTail = () => true, boundaryToken) {
  const circuit = new Circuit();
  const lexical = lexicalSpans('turn', text, grammar);
  const boundary = lexical.find(wire => attrFirst(wire, 'source') === 'reply');
  assert.ok(boundary);
  const split = Number(attrFirst(boundary, boundaryToken ? 'last_start' : 'start'));
  const owner = parseSop(grammar).find(wire => wire.id === 'reply');
  const turn = circuit.makeWire('turn', 'turn.input', { text }, { text: 'string' });
  const tail = lexical.filter(wire => (wire.id === boundary.id || Number(attrFirst(wire, 'start')) >= split) && keepTail(wire))
    .sort((left, right) => Number(attrFirst(left, 'start')) - Number(attrFirst(right, 'start')));
  const inputs = [turn, owner, regionPolicy, ...tail];
  const query = circuit.makeWire('region', 'tool.request_region', {
    turn: turn.id, boundary: boundary.id, owner: owner.id, policy: regionPolicy.id, split, side: 'before',
    boundary_token: boundaryToken, tail: tail.map(wire => wire.id), input: inputs.map(wire => wire.id),
  }, { turn: 'ref', boundary: 'ref', owner: 'ref', policy: 'ref', boundary_token: 'string', tail: 'ref', input: 'ref' });
  return { inputs, query, split, boundary, turn, owner };
}

test('a region returns the original UTF-16 slice and rechecks any carried slice', () => {
  const { inputs, query, split } = region(quoteProbe);
  const [verified] = sliceRequestRegion(inputs, query).add;
  assert.equal(attrFirst(verified, 'status'), 'verified');
  assert.equal(attrFirst(verified, 'text'), 'Reverse “café 🧰”. ');
  assert.equal(Number(attrFirst(verified, 'end')), split);
  assert.ok(matchesRequestRegion(inputs, query, verified));
  for (const fields of [
    { text: [quote('Reverse something else. ')] },
    { end: [writeVal(split - 1)] },
    { start: [writeVal(1)] },
    { owner: [ref('operation')] },
    { turn: [ref('other_turn')] },
    { boundary: [ref('other_span')] },
    { query: [ref('other_query')] },
  ]) assert.ok(!matchesRequestRegion(inputs, query, change(verified, fields)));
});

test('split geometry rejects a crossed owner, unquoted extra clauses, and formatting words inside data quotes', () => {
  const { inputs, query, split, boundary } = region(quoteProbe);
  for (const mutated of [
    change(query, { split: [writeVal(split + 1)] }),
    change(query, { owner: [ref('text')] }),
  ]) assert.equal(attrFirst(sliceRequestRegion(inputs, mutated).add[0], 'status'), 'invalid');
  const crossed = inputs.map(wire => wire.id === boundary.id ? change(wire, { source: [ref('text')] }) : wire);
  assert.equal(attrFirst(sliceRequestRegion(crossed, query).add[0], 'status'), 'invalid');

  const quoted = region('Reverse “café 🧰. Reply with one word.”');
  assert.equal(attrFirst(sliceRequestRegion(quoted.inputs, quoted.query).add[0], 'status'), 'invalid');
  const secondSyntax = syntax + '\n@second syntax.clause form=imperative verb="Explain" complement=$why'
    + '\n@why syntax.nominal head="why"';
  const extra = region(quoteProbe + ' Explain why.', secondSyntax, wire => !['second', 'why'].includes(attrFirst(wire, 'source')));
  assert.equal(attrFirst(sliceRequestRegion(extra.inputs, extra.query).add[0], 'status'), 'invalid');
});

test('a multipart boundary may start only at its evidenced, exact final token', () => {
  const direct = region(quoteProbe, syntax, () => true, 'Reply');
  const [directRegion] = sliceRequestRegion(direct.inputs, direct.query).add;
  assert.equal(attrFirst(directRegion, 'status'), 'verified');
  assert.equal(attrFirst(directRegion, 'text'), 'Reverse “café 🧰”. ');

  const text = 'Inspect café 🧰? Really? Render with one word.';
  const grammar = [
    '@operation syntax.clause form=imperative verb="Inspect" complement=$reply',
    '@reply syntax.nominal head="café 🧰? Really? Render"',
    '@with syntax.relation from=$reply to=$amount marker="with"',
    '@amount syntax.nominal dependent="one" head="word"',
  ].join('\n');
  const { inputs, query, split, boundary } = region(text, grammar, () => true, 'Render');
  assert.equal(split, text.indexOf('Render'));
  const [verified] = sliceRequestRegion(inputs, query).add;
  assert.equal(attrFirst(verified, 'status'), 'verified');
  assert.equal(attrFirst(verified, 'text'), 'Inspect café 🧰? Really? ');
  assert.ok(matchesRequestRegion(inputs, query, verified));
  for (const fields of [
    { split: [writeVal(split + 1)] },
    { boundary_token: [quote('ender')] },
    { split: boundary.attrs.start, boundary_token: [quote('café 🧰? Really? Render')] },
    { boundary_token: [] },
    { owner: [ref('operation')] },
  ]) {
    const forged = change(query, fields);
    assert.equal(attrFirst(sliceRequestRegion(inputs, forged).add[0], 'status'), 'invalid');
    assert.ok(!matchesRequestRegion(inputs, forged, verified));
  }
  for (const fields of [
    { last_start: [writeVal(split - 1)] },
    { last_start: [] },
    { last: [writeVal(attrFirst(boundary, 'first'))] },
    { source: [ref('operation')] },
    { text: [quote('café 🧰? Really? render')] },
  ]) {
    const crossed = inputs.map(wire => wire.id === boundary.id ? change(wire, fields) : wire);
    assert.equal(attrFirst(sliceRequestRegion(crossed, query).add[0], 'status'), 'invalid');
  }
  const earlier = writeVal(text.indexOf('Really'));
  const instead = change(query, { split: [earlier], boundary_token: [quote('Really? Render')] });
  const replaced = inputs.map(wire => wire.id === boundary.id ? change(wire, { last_start: [earlier] }) : wire);
  assert.equal(attrFirst(sliceRequestRegion(replaced, instead).add[0], 'status'), 'invalid');
});

function project(type, profileName, text, fields = {}, status = 'found') {
  const circuit = new Circuit();
  const source = circuit.makeWire('value', 'tool.' + type, { status, value: text }, { value: 'string' });
  const profile = profiles.find(wire => wire.id === 'answer.profile.' + profileName);
  const invocation = circuit.makeWire('invoke', 'tool.verify_answer_projection', {
    source: source.id, profile: profile.id, mode: 'only', ...fields, input: [source.id, profile.id],
  }, { source: 'ref', profile: 'ref', input: 'ref' });
  return verifyAnswerProjection([source, profile], invocation).add[0];
}

test('a presentation projection keeps all value bytes and declines unsupported shapes or success statuses', () => {
  const txt = '  New York  ';
  assert.equal(attrFirst(project('result', 'lookup', txt), 'value'), txt);
  assert.equal(attrFirst(project('result', 'lookup', txt, { mode: 'exact', unit: 'word', count: 2 }), 'value'), txt);
  assert.equal(attrFirst(project('result', 'lookup', txt, { mode: 'exact', unit: 'word', count: 1 }), 'status'), 'mismatch');
  const sentence = 'Décor matters. So does the budget.';
  assert.equal(attrFirst(project('text_result', 'text', sentence, { mode: 'exact', unit: 'sentence', count: 2 }), 'value'), sentence);
  assert.equal(attrFirst(project('text_result', 'text', 'Paris', { mode: 'exact', unit: 'sentence', count: 1 }), 'status'), 'mismatch');
  assert.equal(attrFirst(project('arithmetic_value', 'arithmetic', '-23/7', { mode: 'exact', unit: 'number', count: 1 }), 'value'), '-23/7');
  for (const answer of [
    project('result', 'arithmetic', '12'),
    project('arithmetic_value', 'arithmetic', '12 degrees'),
    project('arithmetic_value', 'arithmetic', '1/0'),
    project('result', 'lookup', '12', { mode: 'exact', unit: 'number', count: 1 }),
    project('result', 'lookup', 'New York', {}, 'ambiguous'),
    project('result', 'lookup', 'New York', {}, 'missing'),
    project('result', 'lookup', 'New York', { mode: 'only', count: 1 }),
  ]) {
    assert.notEqual(attrFirst(answer, 'status'), 'verified');
    assert.equal(attrFirst(answer, 'value'), undefined);
  }
});
