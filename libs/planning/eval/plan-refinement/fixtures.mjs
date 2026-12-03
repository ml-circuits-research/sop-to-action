import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { digest, pools } from '../goal-continuity/fixtures.mjs';

export const casesDirectory = new URL('cases/', import.meta.url);
const heading = '# A4 native planning refinement';
const origin = 'A3 input identity: ';
const sha = /^[0-9a-f]{64}$/u;
const normative = 'Refine open A3 obligations only when the typed input licenses the method. '
  + 'Keep incomplete or ambiguous obligations pending, preserve original dependencies, '
  + 'and grant no authorization to execute or answer.';
export function name(source) {
  return source.kind === 'official' ? source.a3Fixture : 'sqlite-' + source.control + '.md';
}

function attribution(source) {
  if (source.kind === 'sqlite') return 'Controlled native circuit using observed Wikidata records from the pinned local SQLite pack.';
  const directory = '../../../../semantics/eval/official-benchmarks/' + source.pool;
  return 'Native benchmark adaptation under [' + (source.pool === 'arc' ? 'CC BY-SA 4.0' : 'Apache License 2.0')
    + '](' + directory + '/LICENSE). See [source attribution and changes](' + directory + '/NOTICE).';
}

export const a3Digest = wires => digest(formatSop(wires));

export function render(source, wires) {
  return [heading, origin + JSON.stringify(source), attribution(source), '## Request',
    '```sop\n' + formatSop(wires) + '\n```', '## Result', normative].join('\n\n') + '\n';
}

export function readCase(document, filename) {
  const [title, declaration, license, request, body, result, criteria, ...extra] = document.trimEnd().split('\n\n');
  assert.equal(title, heading);
  assert.ok(declaration.startsWith(origin));
  assert.deepEqual([request, result, criteria, extra.length], ['## Request', '## Result', normative, 0]);
  const source = JSON.parse(declaration.slice(origin.length));
  assert.match(source.a3Digest, sha);
  if (source.kind === 'official') {
    assert.deepEqual(Object.keys(source).sort(), ['a3Digest', 'a3Fixture', 'a3FixtureDigest', 'kind', 'pool']);
    assert.ok(pools.includes(source.pool));
    assert.match(source.a3Fixture, new RegExp('^' + source.pool + '-[0-9]{4}-[0-9]{2}\\.md$', 'u'));
    assert.match(source.a3FixtureDigest, sha);
  } else {
    assert.equal(source.kind, 'sqlite');
    assert.deepEqual(Object.keys(source).sort(), ['a3Digest', 'control', 'kind', 'sqliteDigest']);
    assert.match(source.control, /^[a-z]+(?:-[a-z]+)*$/u);
    assert.match(source.sqliteDigest, sha);
  }
  assert.equal(license, attribution(source));
  assert.equal(filename, name(source));
  const contents = /^```sop\n([\s\S]+)\n```$/u.exec(body)?.[1];
  assert.ok(contents);
  const wires = parseSop(contents);
  assert.equal(wires.filter(wire => wire.type === 'plan.goal_preservation').length, 1);
  assert.ok(!wires.some(wire => ['turn.lexical_span', 'turn.passage'].includes(wire.type)
    || wire.type === 'turn.input' && Object.hasOwn(wire.attrs, 'text')));
  assert.equal(a3Digest(wires), source.a3Digest);
  assert.equal(document, render(source, wires));
  return { filename, document, source, wires };
}

export function readCases() {
  return readdirSync(casesDirectory).sort().map(filename =>
    readCase(readFileSync(new URL(filename, casesDirectory), 'utf8'), filename));
}
