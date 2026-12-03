import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { readCases as readA6, inspectA5 } from '../../../execution/eval/native-observations/fixtures.mjs';
import { type, verifyExecution } from '../../../execution/eval/native-observations/oracle.mjs';
import { executeNativeObservations } from '../../../execution/src/index.mjs';

const title = '# A7 native observation realization';
const identity = 'A6 input identity: ';
const contract = 'Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. '
  + 'Use trusted display labels where available. Report no unsupported claim or completed action.';
const attribution = source => source.kind === 'sqlite'
  ? 'Controlled native input uses existing observations from the pinned local SQLite release.'
  : 'Native benchmark adaptation under [' + (source.pool === 'arc' ? 'CC BY-SA 4.0' : 'Apache License 2.0')
    + '](../../../../semantics/eval/official-benchmarks/' + source.pool + '/LICENSE). '
    + 'See [source attribution](../../../../semantics/eval/official-benchmarks/' + source.pool + '/NOTICE).';
export const directory = new URL('cases/', import.meta.url);
export const digest = text => createHash('sha256').update(text).digest('hex');
export const a6Pin = 'ba17d423599674409efe6a19966887237a48e6a0a95e03368c89cbad8de8aec8';
export const sqlitePin = '1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84';
export const inventoryHash = cases => digest(cases.map(row => row.filename + '\0' + row.document + '\0').join(''));

function render(source, wires) {
  return [title, identity + JSON.stringify(source), attribution(source), '## Request',
    '```sop\n' + formatSop(wires) + '\n```', '## Result', contract].join('\n\n') + '\n';
}

export function inspectA6(wires) {
  const circuit = new Circuit(wires);
  const [receipt] = circuit.byType(type.receipt);
  assert.ok(receipt, 'A6 receipt missing');
  const original = wires.filter(wire => !Object.values(type).includes(wire.type));
  const a5 = inspectA5(original);
  const stats = verifyExecution(original, { circuit, receipt, status: field(receipt, 'status'),
    results: circuit.byType(type.value), dispositions: circuit.byType(type.disposition) });
  assert.equal(stats.valueCount, a5.values);
  return stats;
}

function readCase(filename, document) {
  const [heading, origin, , request, fence, result, criteria, ...extra] = document.trimEnd().split('\n\n');
  assert.deepEqual([heading, request, result, criteria, extra.length], [title, '## Request', '## Result', contract, 0]);
  assert.ok(origin.startsWith(identity));
  const source = JSON.parse(origin.slice(identity.length));
  assert.equal(filename, source.a6Fixture);
  for (const key of ['a6FixtureDigest', 'a6CircuitDigest']) assert.match(source[key], /^[a-f0-9]{64}$/u);
  if (source.kind === 'official') {
    assert.deepEqual(Object.keys(source).sort(), ['a6CircuitDigest', 'a6Fixture', 'a6FixtureDigest', 'kind', 'pool']);
    assert.ok(['arc', 'ifeval', 'mtbench'].includes(source.pool));
    assert.match(filename, new RegExp('^' + source.pool + '-[0-9]{4}-[0-9]{2}\\.md$', 'u'));
  } else {
    assert.deepEqual(Object.keys(source).sort(), ['a6CircuitDigest', 'a6Fixture', 'a6FixtureDigest', 'kind', 'sqliteDigest']);
    assert.equal(source.kind, 'sqlite');
    assert.equal(source.sqliteDigest, sqlitePin);
    assert.match(filename, /^sqlite-[a-z]+(?:-[a-z]+)*\.md$/u);
  }
  const sop = /^```sop\n([\s\S]+)\n```$/u.exec(fence)?.[1];
  assert.ok(sop);
  const wires = parseSop(sop);
  assert.ok(!wires.some(wire => ['turn.passage', 'turn.lexical_span'].includes(wire.type)
    || wire.type === 'turn.input' && Object.hasOwn(wire.attrs, 'text')));
  assert.equal(digest(formatSop(wires)), source.a6CircuitDigest);
  assert.equal(document, render(source, wires));
  return { filename, source, document, wires };
}

export function readCases() {
  return readdirSync(directory).sort().map(filename =>
    readCase(filename, readFileSync(new URL(filename, directory), 'utf8')));
}

export function fromA6() {
  const input = readA6();
  assert.equal(inventoryHash(input), a6Pin);
  return input.map(({ filename, document, source, wires: a5 }) => {
    const snapshot = structuredClone(a5);
    const result = executeNativeObservations(a5);
    verifyExecution(snapshot, result);
    assert.deepEqual(a5, snapshot, 'A6 changed frozen source');
    const wires = result.circuit.wires;
    const provenance = { kind: source.kind, a6Fixture: filename, a6FixtureDigest: digest(document),
      a6CircuitDigest: digest(formatSop(wires)),
      ...(source.kind === 'official' ? { pool: source.pool } : { sqliteDigest: source.sqliteDigest }) };
    return { filename, document: render(provenance, wires) };
  });
}
