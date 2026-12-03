import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { readCases as readA5, verifyA4 } from '../../../lowering/eval/native-observations/fixtures.mjs';
import { type, verifyLowering } from '../../../lowering/eval/native-observations/oracle.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';

const title = '# A6 native observations';
const identity = 'A5 input identity: ';
const contract = 'Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. '
  + 'Preserve pending and missing inputs. Report no final answer, external action, or new fact.';
const attribution = source => source.kind === 'sqlite'
  ? 'Controlled native input uses existing observations from the pinned local SQLite release.'
  : 'Native benchmark adaptation under [' + (source.pool === 'arc' ? 'CC BY-SA 4.0' : 'Apache License 2.0')
    + '](../../../../semantics/eval/official-benchmarks/' + source.pool + '/LICENSE). '
    + 'See [source attribution](../../../../semantics/eval/official-benchmarks/' + source.pool + '/NOTICE).';
export const directory = new URL('cases/', import.meta.url);
export const digest = text => createHash('sha256').update(text).digest('hex');
export const a5Pin = 'cf84a633e6e710c7fdcfd295420f5ba92bdcc11b1147c8bcaab6f44e54b32988';
export const sqlitePin = '1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84';
export const inventoryHash = cases => digest(cases.map(row => row.filename + '\0' + row.document + '\0').join(''));

function render(source, wires) {
  return [title, identity + JSON.stringify(source), attribution(source), '## Request',
    '```sop\n' + formatSop(wires) + '\n```', '## Result', contract].join('\n\n') + '\n';
}

export function inspectA5(wires) {
  const circuit = new Circuit(wires);
  const [receipt] = circuit.byType(type.receipt);
  assert.ok(receipt, 'A5 receipt missing');
  const original = wires.filter(wire => !Object.values(type).includes(wire.type));
  const a4 = verifyA4(original);
  const stats = verifyLowering(original, { circuit, receipt, status: field(receipt, 'status'),
    invocations: circuit.byType(type.invocation), dispositions: circuit.byType(type.disposition),
    destinations: circuit.byType(type.destination) });
  assert.equal(stats.values, a4.edgeJoins);
  return { ...stats, invocations: circuit.byType(type.invocation).length };
}

function readCase(filename, document) {
  const [heading, origin, , request, fence, result, criteria, ...extra] = document.trimEnd().split('\n\n');
  assert.deepEqual([heading, request, result, criteria, extra.length], [title, '## Request', '## Result', contract, 0]);
  assert.ok(origin.startsWith(identity));
  const source = JSON.parse(origin.slice(identity.length));
  assert.equal(filename, source.a5Fixture);
  for (const key of ['a5FixtureDigest', 'a5CircuitDigest']) assert.match(source[key], /^[a-f0-9]{64}$/u);
  if (source.kind === 'official') {
    assert.deepEqual(Object.keys(source).sort(), ['a5CircuitDigest', 'a5Fixture', 'a5FixtureDigest', 'kind', 'pool']);
    assert.ok(['arc', 'ifeval', 'mtbench'].includes(source.pool));
    assert.match(filename, new RegExp('^' + source.pool + '-[0-9]{4}-[0-9]{2}\\.md$', 'u'));
  } else {
    assert.deepEqual(Object.keys(source).sort(), ['a5CircuitDigest', 'a5Fixture', 'a5FixtureDigest', 'kind', 'sqliteDigest']);
    assert.equal(source.kind, 'sqlite');
    assert.equal(source.sqliteDigest, sqlitePin);
    assert.match(filename, /^sqlite-[a-z]+(?:-[a-z]+)*\.md$/u);
  }
  const sop = /^```sop\n([\s\S]+)\n```$/u.exec(fence)?.[1];
  assert.ok(sop);
  const wires = parseSop(sop);
  assert.ok(!wires.some(wire => ['turn.passage', 'turn.lexical_span'].includes(wire.type)
    || wire.type === 'turn.input' && Object.hasOwn(wire.attrs, 'text')));
  assert.equal(digest(formatSop(wires)), source.a5CircuitDigest);
  assert.equal(document, render(source, wires));
  return { filename, source, document, wires };
}

export function readCases() {
  return readdirSync(directory).sort().map(filename =>
    readCase(filename, readFileSync(new URL(filename, directory), 'utf8')));
}

export function fromA5() {
  const input = readA5();
  assert.equal(inventoryHash(input), a5Pin);
  return input.map(({ filename, document, source, wires: a4 }) => {
    const snapshot = structuredClone(a4);
    const result = lowerNativeRefinement(a4);
    verifyLowering(snapshot, result);
    assert.deepEqual(a4, snapshot, 'A5 changed frozen source');
    const wires = result.circuit.wires;
    const provenance = { kind: source.kind, a5Fixture: filename, a5FixtureDigest: digest(document),
      a5CircuitDigest: digest(formatSop(wires)),
      ...(source.kind === 'official' ? { pool: source.pool } : { sqliteDigest: source.sqliteDigest }) };
    return { filename, document: render(provenance, wires) };
  });
}
