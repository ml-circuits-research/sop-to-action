import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../../src/core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../src/core/sop.mjs';
import { digest, readPool, sampleCases } from '../../eval/external/sample.mjs';

const read = filename => readFileSync(new URL(filename, import.meta.url), 'utf8');
const schema = new SchemaValidator([fileURLToPath(new URL('schema.sop', import.meta.url))]);
const operations = parseSop(read('operations.sop'));
const budgets = new Map([
  ['table.join', ['max_items']],
  ['graph.retrieve', ['max_items', 'max_depth', 'timeout_ms']],
  ['logic.prove', ['max_items', 'max_depth', 'timeout_ms']],
  ['external.fetch', ['timeout_ms']],
  ['external.write', ['timeout_ms']],
]);

function of(wires, type) {
  return wires.filter(wire => wire.type === type);
}

function validate(wires) {
  const checked = schema.validate(wires, { strictUnknownTypes: true });
  assert.deepEqual(checked.violations, []);
  const byId = new Map(wires.map(wire => [wire.id, wire]));
  assert.equal(byId.size, wires.length, 'Duplicate wire ID');
  for (const wire of wires) {
    for (const values of Object.values(wire.attrs)) {
      for (const value of values) if (value.kind === 'ref') assert.ok(byId.has(value.v), `Missing wire: ${value.v}`);
    }
  }
  return byId;
}

const catalog = validate(operations);
const ownedPorts = new Map();
for (const operation of of(operations, 'design.operation')) {
  assert.equal(attrFirst(operation, 'name'), operation.id);
  const names = new Set();
  for (const id of attrValues(operation, 'ports')) {
    assert.ok(!ownedPorts.has(id), `Duplicate owner for ${id}`);
    ownedPorts.set(id, operation.id);
    const port = catalog.get(id);
    const name = attrFirst(port, 'direction') + ':' + attrFirst(port, 'name');
    assert.ok(!names.has(name), `Duplicate named port ${name}`);
    names.add(name);
  }
  assert.ok([...names].some(name => name.startsWith('output:')), `Operation ${operation.id} has no output`);
}
assert.equal(ownedPorts.size, of(operations, 'design.port').length);

function verify(text) {
  const fixture = parseSop(text);
  const byId = validate([...operations, ...fixture]);
  for (const wire of fixture) {
    assert.ok(['design.plan', 'design.action', 'design.artifact', 'design.bind', 'design.permit'].includes(wire.type),
      `Unexpected fixture wire: ${wire.id}`);
  }
  const plans = of(fixture, 'design.plan');
  assert.equal(plans.length, 1, 'One plan required');
  const actions = of(fixture, 'design.action');
  assert.ok(actions.length > 0, 'Missing actions');
  const produced = new Map();
  const inputs = new Map(actions.map(action => [action.id, []]));
  const attached = new Map();
  for (const binding of of(fixture, 'design.bind')) {
    const action = byId.get(attrFirst(binding, 'action'));
    const port = byId.get(attrFirst(binding, 'port'));
    const artifact = byId.get(attrFirst(binding, 'artifact'));
    assert.equal(ownedPorts.get(port.id), attrFirst(action, 'operation'), `Foreign port in ${binding.id}`);
    assert.equal(attrFirst(artifact, 'kind'), attrFirst(port, 'kind'), `Artifact kind mismatch in ${binding.id}`);

    const key = action.id + ':' + port.id;
    if (!attached.has(key)) attached.set(key, []);
    attached.get(key).push(Number(attrFirst(binding, 'position')));
    if (attrFirst(port, 'direction') === 'output') {
      assert.equal(attrFirst(artifact, 'origin'), 'planned', `Cannot rewrite input artifact ${artifact.id}`);
      assert.ok(!produced.has(artifact.id), `Multiple writers for ${artifact.id}`);
      produced.set(artifact.id, action.id);
    } else inputs.get(action.id).push(artifact.id);
  }

  const permits = new Set();
  for (const action of actions) {
    const operation = byId.get(attrFirst(action, 'operation'));
    for (const portId of attrValues(operation, 'ports')) {
      const positions = (attached.get(action.id + ':' + portId) ?? []).sort((a, b) => a - b);
      const card = attrFirst(byId.get(portId), 'cardinality');
      assert.ok(card === 'many' || positions.length === 1 || (card === 'optional' && !positions.length),
        `Wrong cardinality for ${action.id}:${portId}`);
      assert.deepEqual(positions, positions.map((_, i) => i + 1), `Noncontiguous positions for ${action.id}:${portId}`);
    }

    for (const field of budgets.get(operation.id) ?? []) {
      assert.ok(attrFirst(action, field), `Missing ${field} on ${action.id}`);
    }
    const effect = attrFirst(operation, 'effect');
    const permit = byId.get(attrFirst(action, 'permit'));
    if (effect.startsWith('external_')) {
      assert.equal(attrFirst(permit ?? {}, 'action'), action.id, `Missing or foreign permit on ${action.id}`);
      assert.equal(attrFirst(permit, 'effect'), effect, `Wrong permit effect on ${action.id}`);
      const origin = new URL(attrFirst(permit, 'origin'));
      assert.equal(origin.protocol, 'https:');
      assert.equal(origin.origin, attrFirst(permit, 'origin'), 'Permit must name an exact HTTPS origin');
      assert.equal(attrFirst(permit, 'method'), effect === 'external_read' ? 'GET' : 'POST');
      assert.ok(attrFirst(permit, 'authorization')?.trim(), 'Explicit authorization must be referenced');
      if (effect === 'external_write') assert.ok(attrFirst(permit, 'idempotency_key')?.trim(), 'Write needs idempotency key');
      permits.add(permit.id);
    } else assert.equal(permit, undefined, `Unexpected permit on ${action.id}`);
  }
  assert.equal(permits.size, of(fixture, 'design.permit').length, 'Unused permit');

  for (const artifact of of(fixture, 'design.artifact')) {
    if (attrFirst(artifact, 'origin') === 'planned') {
      assert.ok(produced.has(artifact.id), `Unproduced artifact: ${artifact.id}`);
      assert.equal(attrFirst(artifact, 'literal'), undefined, `Planned value in input circuit: ${artifact.id}`);
      assert.equal(attrFirst(artifact, 'locator'), undefined, `Planned locator in input circuit: ${artifact.id}`);
    } else assert.ok(attrFirst(artifact, 'literal') || attrFirst(artifact, 'locator'), `Missing input descriptor: ${artifact.id}`);
  }

  const order = [];
  const visited = new Set();
  const active = new Set();
  function visit(id) {
    if (visited.has(id)) return;
    assert.ok(!active.has(id), `Action dependency cycle: ${id}`);
    active.add(id);
    for (const artifact of inputs.get(id)) {
      const producer = produced.get(artifact);
      if (producer) visit(producer);
    }
    active.delete(id);
    visited.add(id);
    order.push(id);
  }
  for (const artifact of attrValues(plans[0], 'returns')) {
    assert.ok(produced.has(artifact), `Plan return lacks a producer: ${artifact}`);
    visit(produced.get(artifact));
  }
  assert.equal(order.length, actions.length, 'Unreachable action');
  return order;
}

const fixtures = readdirSync(new URL('./', import.meta.url)).filter(name => name.endsWith('.sop')
  && !['schema.sop', 'operations.sop'].includes(name)).sort();
for (const name of fixtures) {
  const order = verify(read(name));
  console.log(`${name} (${order.length} actions): ${order.join(' → ')}`);
}

const edit = read('edit-sequence.sop');
assert.throws(() => verify(edit.replace('artifact=$normalized position=1\n@split.output', 'artifact=$spans position=1\n@split.output')),
  /Artifact kind mismatch/u);
assert.throws(() => verify(edit.replace('artifact=$text position=1', 'artifact=$normalized position=1')),
  /dependency cycle/u);
assert.throws(() => verify(read('external-read.sop').replace('permit=$grant', '')),
  /Missing or foreign permit/u);
assert.throws(() => verify(read('graph-comparison.sop').replace('max_depth=1', '')),
  /Missing max_depth/u);
assert.throws(() => verify(edit.replace('artifact=$projected position=1\n\n@template design.action',
  'artifact=$projected position=1\n@copy design.bind action=$format port=$sequence.to_table.output.table artifact=$projected position=2\n@template design.action')),
  /Multiple writers/u);

const pool = readPool('wildbench-100');
const panel = JSON.parse(read('transfer.json'));
assert.equal(panel.manifestDigest, pool.manifestDigest);
const selected = sampleCases(pool.cases, panel.percent, panel.seed);
assert.deepEqual(panel.cases.map(item => [item.id, item.turns, item.textDigest]),
  selected.map(item => [item.id, item.turns.length, digest(JSON.stringify(item.turns))]));
console.log(`Verified ${fixtures.length} circuits, five rejected mutations and ${selected.length} independent transfer cases.`);
