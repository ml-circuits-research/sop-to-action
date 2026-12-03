import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { createDialogueSemantics } from '../../semantics/src/dialogue.mjs';
import { admitPlanningArguments, explainPlanningArguments, requestPlanningArguments } from '../src/index.mjs';

const iri = id => 'http://www.wikidata.org/entity/' + id;
const predicate = id => 'http://www.wikidata.org/prop/direct/' + id;

function reading(...properties) {
  return {
    text: properties.map(property => 'What is its ' + property + '?').join(' '),
    parse: { sop: properties.flatMap((property, i) => [
      '@ask.' + i + ' syntax.clause form=interrogative verb="is" subject=$property.' + i + ' complement=$question.' + i,
      '@question.' + i + ' syntax.nominal head="What"',
      '@property.' + i + ' syntax.nominal dependent="its" head=' + JSON.stringify(property),
    ]).join('\n') },
  };
}

function replay(t, properties, withStore = true) {
  const store = openKnowledgeStore({ storage: 'memory',
    aliases: [[iri('Q45'), 'Portugal']],
    edges: parseSop('@lisbon kb.edge subject="' + iri('Q45') + '" predicate="' + predicate('P36')
      + '" object="' + iri('Q597') + '" source=wikidata5m source_id="fixture:lisbon"'),
  });
  const dialogue = createDialogueSemantics({ knowledgeStore: withStore ? store : null });
  t.after(() => { dialogue.close(); store.close(); });
  const conversation = dialogue.createConversation('automatic-argument-ports');
  conversation.turn({
    text: 'Describe Portugal.',
    parse: { sop: '@topic syntax.nominal head="Portugal"\n@description syntax.clause form=imperative verb="Describe" complement=$topic' },
  });
  return conversation.turn(reading(...properties)).semantics.wires;
}

const field = attrFirst;
const catalog = relation => parseSop('@catalog plan.read_only_argument_consumer use=read_only_lookup predicate="' + relation + '"');
const addedTypes = (wires, graph) => {
  const incoming = new Set(wires.map(wire => wire.id));
  return new Set(graph.wires.filter(wire => !incoming.has(wire.id)).map(wire => wire.type));
};

test('installed consumer sends separate canonical semantic demands to read-only argument admission', t => {
  const wires = replay(t, ['capital', 'currency']);
  const original = structuredClone(wires);
  const graph = requestPlanningArguments(wires);
  const requests = graph.byType('plan.argument_request');
  assert.equal(requests.length, 2);
  const resultByRequest = new Map(graph.byType('plan.argument_admission').map(wire => [field(wire, 'request'), wire]));
  assert.equal(resultByRequest.size, 2);
  for (const request of requests) {
    const role = graph.get(field(request, 'role'));
    const scope = graph.get(field(role, 'scope'));
    const demand = graph.byType('relation.demand').find(wire => field(wire, 'role') === role.id);
    const result = resultByRequest.get(request.id);
    assert.ok(result);
    assert.equal(field(request, 'demand'), demand.id);
    assert.equal(field(request, 'predicate'), field(demand, 'predicate'));
    assert.deepEqual(attrValues(request, 'consumer'), ['argument.outgoing_relation']);
    assert.equal(graph.get('argument.outgoing_relation').type, 'plan.read_only_argument_consumer');
    assert.equal(field(request, 'use'), 'read_only_lookup');
    assert.equal(field(result, 'scope'), scope.id);
    assert.deepEqual(attrValues(result, 'candidate'), attrValues(scope, 'candidate'));
    if (field(role, 'term') === 'capital') {
      assert.equal(field(result, 'status'), 'admitted');
      assert.equal(field(result, 'entity'), iri('Q45'));
      assert.equal(field(result, 'authority'), 'provisional');
    } else {
      assert.equal(field(result, 'status'), 'pending');
      assert.equal(field(result, 'reason'), 'no_positive_support');
      assert.equal(field(result, 'entity'), undefined);
    }
  }
  assert.equal(new Set(requests.map(wire => field(wire, 'role'))).size, 2);
  assert.deepEqual(wires, original);
  assert.deepEqual(addedTypes(wires, graph), new Set(['plan.argument_request', 'plan.argument_admission', 'plan.read_only_argument_consumer']));
});

test('replacement catalogs scope automatic ports to exact predicates and never authorize effects', t => {
  const wires = replay(t, ['capital', 'currency']);
  for (const property of ['P36', 'P38']) {
    const graph = requestPlanningArguments(wires, { consumers: catalog(predicate(property)) });
    const requests = graph.byType('plan.argument_request');
    assert.equal(requests.length, 1);
    assert.equal(field(requests[0], 'predicate'), predicate(property));
    assert.deepEqual(attrValues(requests[0], 'consumer'), ['catalog']);
    assert.equal(field(graph.get('catalog'), 'predicate'), predicate(property));
  }
  const unmatched = requestPlanningArguments(wires, { consumers: catalog(predicate('P19')) });
  const empty = requestPlanningArguments(wires, { consumers: [] });
  assert.deepEqual(unmatched.wires, wires);
  assert.deepEqual(empty.wires, wires);
  assert.throws(() => requestPlanningArguments(wires, {
    consumers: parseSop('@effect plan.read_only_argument_consumer use=write'),
  }), /invalid read-only argument consumer catalog/iu);
  assert.throws(() => requestPlanningArguments([...wires, ...parseSop(
    '@manual plan.argument_request role=$some.role predicate="urn:example:property" use=read_only_lookup',
  )]), /outgoing semantic circuit/iu);
});

test('unknown properties emit no automatic port and an unavailable licensed lookup stays pending', t => {
  const unsupported = replay(t, ['ornament']);
  assert.ok(unsupported.some(wire => wire.type === 'relation.role'));
  assert.equal(unsupported.some(wire => wire.type === 'relation.demand'), false);
  assert.deepEqual(requestPlanningArguments(unsupported).wires, unsupported);

  const wires = replay(t, ['capital'], false);
  const graph = requestPlanningArguments(wires);
  assert.equal(graph.byType('plan.argument_request').length, 1);
  const [result] = graph.byType('plan.argument_admission');
  assert.equal(field(result, 'status'), 'pending');
  assert.equal(field(result, 'reason'), 'unavailable');
  assert.equal(field(result, 'entity'), undefined);
});

test('overlapping consumers share one request per demand and only active catalog entries survive', t => {
  const wires = replay(t, ['capital', 'currency']);
  const consumers = parseSop([
    '@general plan.read_only_argument_consumer use=read_only_lookup',
    '@capital plan.read_only_argument_consumer use=read_only_lookup predicate="' + predicate('P36') + '"',
    '@unrelated plan.read_only_argument_consumer use=read_only_lookup predicate="' + predicate('P19') + '"',
  ].join('\n'));
  const graph = requestPlanningArguments(wires, { consumers });
  assert.equal(graph.byType('plan.argument_request').length, 2);
  assert.equal(graph.byType('plan.argument_admission').length, 2);
  assert.deepEqual(graph.byType('plan.read_only_argument_consumer').map(wire => wire.id), ['general', 'capital']);
  for (const request of graph.byType('plan.argument_request')) {
    assert.deepEqual(attrValues(request, 'consumer'),
      field(request, 'predicate') === predicate('P36') ? ['general', 'capital'] : ['general']);
  }
  const changed = requestPlanningArguments(wires, { consumers: consumers.slice(1) });
  const [only] = changed.byType('plan.argument_request');
  assert.equal(changed.byType('plan.argument_request').length, 1);
  assert.deepEqual(attrValues(only, 'consumer'), ['capital']);
  assert.deepEqual(changed.byType('plan.read_only_argument_consumer').map(wire => wire.id), ['capital']);
});

test('catalog identities cannot shadow semantic, peer or policy identities', t => {
  const wires = replay(t, ['capital']);
  for (const id of [wires[0].id, 'argument.lookup', 'argument.outgoing_relation']) {
    const consumers = parseSop('@' + id + ' plan.read_only_argument_consumer use=read_only_lookup');
    assert.throws(() => requestPlanningArguments(wires, { consumers }), /duplicate|reserved/iu);
  }
  const consumers = catalog(predicate('P36'));
  assert.throws(() => requestPlanningArguments(wires, { consumers: [...consumers, ...consumers] }), /duplicate/iu);
});

test('admission rejects automatic provenance that belongs to a different demand or capability', t => {
  const wires = replay(t, ['capital', 'currency']);
  const graph = requestPlanningArguments(wires);
  const [first, second] = graph.byType('plan.argument_request');
  const [consumer] = graph.byType('plan.read_only_argument_consumer');
  const wrongDemand = structuredClone(first);
  wrongDemand.attrs.demand = second.attrs.demand;
  assert.throws(() => admitPlanningArguments([...wires, consumer, wrongDemand]),
    /invalid demand or consumer provenance/iu);

  const wrongConsumer = structuredClone(consumer);
  wrongConsumer.attrs.predicate = [writeVal(field(second, 'predicate'), 'string')];
  assert.throws(() => admitPlanningArguments([...wires, wrongConsumer, first]),
    /invalid demand or consumer provenance/iu);
});

test('explanation binds missing consumers to each licensed demand in the inspected catalog', t => {
  const wires = replay(t, ['capital', 'currency', 'ornament']);
  assert.ok(wires.some(wire => wire.type === 'relation.role' && field(wire, 'term') === 'ornament'));
  for (const consumers of [[], catalog(predicate('P19'))]) {
    const graph = explainPlanningArguments(wires, { consumers });
    const gaps = graph.byType('plan.argument_gap');
    assert.deepEqual(graph.wires.slice(0, wires.length), wires);
    assert.deepEqual(gaps.map(gap => field(gap, 'predicate')).sort(), [predicate('P36'), predicate('P38')]);
    for (const gap of gaps) {
      const demand = graph.get(field(gap, 'demand'));
      const role = graph.get(field(gap, 'role'));
      assert.equal(field(gap, 'scope'), field(demand, 'scope'));
      assert.equal(field(gap, 'scope'), field(role, 'scope'));
      assert.equal(role.id, field(demand, 'role'));
      assert.equal(field(gap, 'use'), 'read_only_lookup');
      assert.equal(field(gap, 'reason'), 'no_compatible_consumer');
      assert.deepEqual(attrValues(gap, 'considered_consumer'), consumers.map(wire => wire.id));
    }
    assert.deepEqual(addedTypes(wires, graph), new Set([
      'plan.argument_gap',
      ...consumers.map(wire => wire.type),
    ]));
    assert.deepEqual(requestPlanningArguments(wires, { consumers }).wires, wires);
  }
});

test('a matched consumer retains its own admission reason while a sibling has a catalog gap', t => {
  const wires = replay(t, ['capital', 'currency']);
  const consumers = catalog(predicate('P38'));
  const graph = explainPlanningArguments(wires, { consumers });
  const [gap] = graph.byType('plan.argument_gap');
  assert.equal(graph.byType('plan.argument_gap').length, 1);
  assert.equal(field(gap, 'predicate'), predicate('P36'));
  const [admission] = graph.byType('plan.argument_admission');
  const request = graph.get(field(admission, 'request'));
  assert.equal(graph.byType('plan.argument_request').length, 1);
  assert.equal(field(request, 'predicate'), predicate('P38'));
  assert.equal(field(admission, 'status'), 'pending');
  assert.equal(field(admission, 'reason'), 'no_positive_support');
  assert.deepEqual(graph.wires.filter(wire => wire !== gap), requestPlanningArguments(wires, { consumers }).wires);
  assert.deepEqual(addedTypes(wires, graph), new Set([
    'plan.argument_gap', 'plan.argument_request', 'plan.argument_admission', 'plan.read_only_argument_consumer',
  ]));
});
