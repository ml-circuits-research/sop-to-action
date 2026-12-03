import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { sliceRequestRegion } from '../../execution/src/answer-projection.mjs';
import { projectSurfaceOccurrence } from '../src/surface-occurrence.mjs';

const c = new Circuit();
const ref = value => writeVal(value, 'ref');
const str = value => writeVal(value, 'string');
const patch = (wire, fields, id = wire.id) => ({ ...wire, id, attrs: { ...wire.attrs, ...fields } });
const policy = parseSop(readFileSync(new URL(
  '../../../knowledge/preferences/defaults/answer-projection.sop', import.meta.url), 'utf8'))[0];

function fixture({ value = 'Cité 🧰-Nord', gap = '? ', direct = false, close = '', carry = false, usePolicy = policy } = {}) {
  const head = direct ? value : value + gap + 'Render';
  const text = 'Inspect ' + value + gap + 'Render' + close + ' with one word.';
  const grammar = [
    '@content syntax.clause form=imperative verb="Inspect" complement=$owner',
    '@owner syntax.nominal head=' + JSON.stringify(head),
    ...(direct ? ['@render syntax.clause form=imperative verb="Render"'] : []),
    '@marker syntax.relation from=$' + (direct ? 'render' : 'owner') + ' to=$quantity marker="with"',
    '@quantity syntax.nominal dependent="one" head="word"',
  ].join('\n');
  const syntax = parseSop(grammar);
  const lexical = lexicalSpans('turn', text, grammar);
  const get = (wires, id) => wires.find(wire => wire.id === id);
  const span = lexical.find(wire => attrFirst(wire, 'source') === 'owner');
  const boundary = direct ? lexical.find(wire => attrFirst(wire, 'source') === 'render') : span;
  const turn = c.makeWire('turn', 'turn.input', { text }, { text: 'string' });
  const owner = get(syntax, 'owner');
  const boundaryOwner = get(syntax, direct ? 'render' : 'owner');
  const tail = lexical.filter(wire => wire.id === boundary.id || Number(attrFirst(wire, 'start')) >= Number(attrFirst(boundary, 'end')))
    .sort((left, right) => Number(attrFirst(left, 'start')) - Number(attrFirst(right, 'start')));
  const upstream = [turn, boundaryOwner, usePolicy, ...tail];
  const regionQuery = c.makeWire('region', 'tool.request_region', {
    turn: turn.id, owner: boundaryOwner.id, boundary: boundary.id, policy: usePolicy.id,
    split: Number(attrFirst(boundary, 'last_start')), boundary_token: 'Render', side: 'before',
    tail: tail.map(wire => wire.id), input: upstream.map(wire => wire.id),
  }, { turn: 'ref', owner: 'ref', boundary: 'ref', policy: 'ref', boundary_token: 'string', tail: 'ref', input: 'ref' });
  const region = sliceRequestRegion(upstream, regionQuery).add[0];
  const input = [...new Map([...upstream, owner, span, regionQuery, ...(carry ? [region] : [])]
    .map(wire => [wire.id, wire])).values()];
  const query = c.makeWire('project', 'tool.project_surface_occurrence', {
    turn: turn.id, owner: owner.id, span: span.id, region_query: regionQuery.id, region: carry ? region.id : undefined,
    input: input.map(wire => wire.id),
  }, { turn: 'ref', owner: 'ref', span: 'ref', region_query: 'ref', region: 'ref', input: 'ref' });
  return { query, input, turn, region, regionQuery, span, syntax };
}

const verify = (fixture, query = fixture.query, input = fixture.input) =>
  projectSurfaceOccurrence(input, query).add[0];

test('exact occurrence projection keeps nonzero UTF-16 bounds and interior spelling', () => {
  for (const options of [{}, { carry: true }, { direct: true }, { direct: true, carry: true }]) {
    const fixtureResult = fixture(options);
    const result = verify(fixtureResult);
    assert.equal(attrFirst(result, 'status'), 'verified', JSON.stringify(options));
    assert.equal(attrFirst(result, 'turn'), fixtureResult.turn.id);
    assert.equal(attrFirst(result, 'span'), fixtureResult.span.id);
    assert.equal(attrFirst(result, 'region_query'), fixtureResult.regionQuery.id);
    assert.equal(attrFirst(result, 'region'), options.carry ? fixtureResult.region.id : undefined);
    assert.equal(attrFirst(result, 'text'), 'Cité 🧰-Nord');
    assert.equal(attrFirst(result, 'gap'), options.direct ? undefined : '? ');
    assert.equal(Number(attrFirst(result, 'start')), 'Inspect '.length);
    assert.equal(Number(attrFirst(result, 'end')), 'Inspect Cité 🧰-Nord'.length);
  }
});

test('quoted splits, ambiguous trailing punctuation, unauthorized delimiters and empty stems are refused', () => {
  const alternate = patch(policy, { terminal: [str('.')] });
  const semicolonPolicy = patch(policy, { terminal: [str(';'), str('.')] });
  const permitted = verify(fixture({ gap: '; ', usePolicy: semicolonPolicy }));
  assert.equal(attrFirst(permitted, 'status'), 'verified');
  assert.equal(attrFirst(permitted, 'text'), 'Cité 🧰-Nord');
  for (const options of [
    { value: '“Cité 🧰-Nord', close: '”' },
    { value: 'Cité Inc.' },
    { gap: '; ' },
    { value: '' },
    { usePolicy: alternate },
  ]) {
    const result = verify(fixture(options));
    assert.equal(attrFirst(result, 'status'), 'invalid', JSON.stringify(options));
    assert.equal(attrFirst(result, 'text'), undefined);
  }
});

test('an intact region ID cannot authorize crossed parts, bytes, offsets, or inputs', () => {
  const f = fixture({ carry: true });
  for (const [wire, fields] of [
    [f.region, { text: [str('a changed value')] }],
    [f.region, { end: [writeVal(Number(attrFirst(f.region, 'end')) - 1)] }],
    [f.region, { query: [ref('other-region')] }],
    [f.span, { start: [writeVal(Number(attrFirst(f.span, 'start')) + 1)] }],
    [f.span, { occurrence: [writeVal(2)] }],
    [f.span, { penultimate_end: [writeVal(Number(attrFirst(f.span, 'start')) + 4)] }],
    [f.span, { source: [ref('content')] }],
    [f.span, { turn: [ref('other-turn')] }],
    [f.span, { text: [str('Cité 🧰-Sud? Render')] }],
  ]) {
    const input = f.input.map(record => record.id === wire.id ? patch(record, fields) : record);
    assert.equal(attrFirst(verify(f, f.query, input), 'status'), 'invalid', JSON.stringify(fields));
  }
  const sibling = f.syntax.find(wire => wire.id === 'content');
  const otherOwner = patch(f.query, {
    owner: [ref(sibling.id)], input: [...f.query.attrs.input, ref(sibling.id)],
  });
  assert.equal(attrFirst(verify(f, otherOwner, [...f.input, sibling]), 'status'), 'invalid');
  assert.equal(attrFirst(verify(f, f.query, [...f.input, sibling]), 'status'), 'invalid');
  const duplicate = patch(f.query, { input: [...f.query.attrs.input, f.query.attrs.input[0]] });
  assert.equal(attrFirst(verify(f, duplicate), 'status'), 'invalid');
});
