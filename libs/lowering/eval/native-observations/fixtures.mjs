import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { readCases as readA4Cases } from '../../../planning/eval/plan-refinement/fixtures.mjs';
import { verifyRefinement } from '../../../planning/eval/plan-refinement/oracle.mjs';
import { refinePlanningGoals } from '../../../planning/src/index.mjs';

const heading = '# A5 native observation lowering';
const identity = 'A4 input identity: ';
const requirement = 'Preserve the original refinement and pending dispositions. Lower supported observed relation reads '
  + 'to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. '
  + 'The projection creates no executed operation, result value, answer, or authorization.';
const attribution = source => source.kind === 'sqlite'
  ? 'Controlled native input uses existing observations from the pinned local SQLite release.'
  : 'Native benchmark adaptation under [' + (source.pool === 'arc' ? 'CC BY-SA 4.0' : 'Apache License 2.0')
    + '](../../../../semantics/eval/official-benchmarks/' + source.pool + '/LICENSE). '
    + 'See [source attribution](../../../../semantics/eval/official-benchmarks/' + source.pool + '/NOTICE).';
const sha = /^[a-f0-9]{64}$/u;
const pools = new Set(['arc', 'ifeval', 'mtbench']);
const scopeTypes = new Set(['plan.refinement_receipt', 'plan.goal_refinement', 'plan.refinement_blocker',
  'plan.declarative_read_step', 'plan.provisional_subgoal']);
export const directory = new URL('cases/', import.meta.url);
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const circuitDigest = wires => digest(formatSop(wires));
export const cohortHash = 'cb60ef35fa368901571d5294b5cad43a4d3be591f6975d26aad037305fd4619b';

export function verifyA4(wires) {
  const circuit = new Circuit(wires);
  const [receipt] = circuit.byType('plan.refinement_receipt');
  assert.ok(receipt, 'An A4 refinement receipt must be present');
  const result = { receipt, circuit, status: field(receipt, 'status'),
    refinements: circuit.byType('plan.goal_refinement'), steps: circuit.byType('plan.declarative_read_step'),
    provisionalSubgoals: circuit.byType('plan.provisional_subgoal') };
  const established = wires.filter(wire => !scopeTypes.has(wire.type));
  return verifyRefinement(established, result);
}

export function render(source, wires) {
  return [heading, identity + JSON.stringify(source), attribution(source), '## Request',
    '```sop\n' + formatSop(wires) + '\n```', '## Result', requirement].join('\n\n') + '\n';
}

export function readCase(filename, document) {
  const [title, origin, license, request, fence, result, criteria, ...extra] = document.trimEnd().split('\n\n');
  assert.equal(title, heading);
  assert.ok(origin.startsWith(identity));
  assert.deepEqual([request, result, criteria, extra.length], ['## Request', '## Result', requirement, 0]);
  const source = JSON.parse(origin.slice(identity.length));
  assert.equal(filename, source.a4Fixture);
  assert.match(source.a4FixtureDigest, sha);
  assert.match(source.a4CircuitDigest, sha);
  if (source.kind === 'official') {
    assert.deepEqual(Object.keys(source).sort(), ['a4CircuitDigest', 'a4Fixture', 'a4FixtureDigest', 'kind', 'pool']);
    assert.ok(pools.has(source.pool));
    assert.match(filename, new RegExp('^' + source.pool + '-[0-9]{4}-[0-9]{2}\\.md$', 'u'));
  } else {
    assert.equal(source.kind, 'sqlite');
    assert.deepEqual(Object.keys(source).sort(), ['a4CircuitDigest', 'a4Fixture', 'a4FixtureDigest', 'kind', 'sqliteDigest']);
    assert.match(filename, /^sqlite-[a-z]+(?:-[a-z]+)*\.md$/u);
    assert.match(source.sqliteDigest, sha);
  }
  assert.equal(license, attribution(source));
  const sop = /^```sop\n([\s\S]+)\n```$/u.exec(fence)?.[1];
  assert.ok(sop, 'Expected typed A4 SOP in the request');
  const wires = parseSop(sop);
  assert.equal(new Set(wires.map(wire => wire.id)).size, wires.length, 'Duplicate A4 address');
  assert.ok(!wires.some(wire => ['turn.passage', 'turn.lexical_span'].includes(wire.type)
    || wire.type === 'turn.input' && Object.hasOwn(wire.attrs, 'text')));
  assert.equal(circuitDigest(wires), source.a4CircuitDigest, 'Frozen A4 circuit digest differs');
  assert.equal(document, render(source, wires));
  return { filename, source, wires, document };
}

export function readCases() {
  return readdirSync(directory).sort().map(filename =>
    readCase(filename, readFileSync(new URL(filename, directory), 'utf8')));
}

export function fromA4() {
  const hash = createHash('sha256');
  const cases = readA4Cases().map(({ filename, source: a4, wires: a3, document }) => {
    hash.update(filename).update('\0').update(document).update('\0');
    const frozen = structuredClone(a3);
    const result = refinePlanningGoals(a3);
    verifyRefinement(frozen, result);
    assert.deepEqual(a3, frozen, 'A4 mutated its frozen A3 input');
    const wires = result.circuit.wires;
    const source = {
      kind: a4.kind, a4Fixture: filename, a4FixtureDigest: digest(document), a4CircuitDigest: circuitDigest(wires),
      ...(a4.kind === 'official' ? { pool: a4.pool } : { sqliteDigest: a4.sqliteDigest }),
    };
    return { filename, source, wires, document: render(source, wires) };
  });
  assert.equal(hash.digest('hex'), cohortHash, 'A4 upstream fixture cohort changed');
  assert.equal(cases.filter(row => row.source.kind === 'official').length, 108);
  assert.equal(cases.filter(row => row.source.kind === 'sqlite').length, 14);
  return cases;
}
