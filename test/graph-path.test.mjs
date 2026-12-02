import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { openKnowledgeStore } from '../src/knowledge-pack/store.mjs';
import { readGraphPath } from '../src/runtime/graph-path.mjs';

const [policy, first, second, third, probe] = parseSop([
  '@policy graph.path_policy subject_namespace="urn:test:lemma:" hop_limit=4 query_limit=16 evidence_limit=16 step=$first step=$second step=$third',
  '@first graph.path_step predicate="urn:test:sense" endpoint_prefix="urn:test:sense:n:"',
  '@second graph.path_step predicate="urn:test:synset"',
  '@third graph.path_step predicate="urn:test:domain"',
  '@probe ground.path_probe request=$request policy=$policy label="example" input=$policy input=$first input=$second input=$third',
].join('\n'));

function edge(id, subject, predicate, object) {
  const [row] = parseSop('@' + id + ' kb.edge subject=' + JSON.stringify('urn:test:' + subject)
    + ' predicate=' + JSON.stringify('urn:test:' + predicate) + ' object=' + JSON.stringify('urn:test:' + object)
    + ' source=fixture source_id=' + JSON.stringify(id));
  return row;
}

const graph = [
  edge('edge.first', 'lemma:example', 'sense', 'sense:n:one'),
  edge('edge.second', 'lemma:example', 'sense', 'sense:n:two'),
  edge('edge.verb', 'lemma:example', 'sense', 'sense:v:other'),
  edge('edge.one', 'sense:n:one', 'synset', 'synset:1'),
  edge('edge.two', 'sense:n:two', 'synset', 'synset:2'),
  edge('edge.class_one', 'synset:1', 'domain', 'class:entity'),
  edge('edge.class_two', 'synset:2', 'domain', 'class:entity'),
];
const aliases = [['urn:test:lemma:example', 'example']];

function run(edges, path = [policy, first, second, third], names = aliases) {
  const store = openKnowledgeStore({ storage: 'memory', edges, aliases: names });
  try { return readGraphPath(store, path, probe); }
  finally { store.close(); }
}

test('reads the declared path, keeps all in-scope branches and their source evidence', () => {
  const { add: [result], publish } = run(graph);
  assert.equal(attrFirst(result, 'status'), 'path_found');
  assert.equal(attrFirst(result, 'terminal'), 'urn:test:class:entity');
  const expected = graph.filter(({ id }) => id !== 'edge.verb').map(({ id }) => id).sort();
  assert.deepEqual(attrValues(result, 'evidence').sort(), expected);
  assert.deepEqual(publish.map(({ id }) => id).sort(), expected);
});

test('conflicts and incomplete branches cannot license a class', () => {
  const mixed = [...graph.slice(0, -1), edge('edge.class_two', 'synset:2', 'domain', 'class:other')];
  assert.equal(attrFirst(run(mixed).add[0], 'status'), 'path_ambiguous');
  assert.equal(attrFirst(run(graph.slice(0, -1)).add[0], 'status'), 'path_missing');
  assert.equal(attrFirst(run(graph, [policy, first, second, third], []).add[0], 'status'), 'path_missing');
});

test('limits disallow false uniqueness even if the first returns would agree', () => {
  const bounded = structuredClone(policy);
  bounded.attrs.hop_limit = ['2'];
  assert.equal(attrFirst(run(graph, [bounded, first, second, third]).add[0], 'status'), 'path_limit');
  bounded.attrs.hop_limit = ['4'];
  bounded.attrs.query_limit = ['2'];
  assert.equal(attrFirst(run(graph, [bounded, first, second, third]).add[0], 'status'), 'path_limit');
  bounded.attrs.query_limit = ['16'];
  bounded.attrs.evidence_limit = ['2'];
  assert.equal(attrFirst(run(graph, [bounded, first, second, third]).add[0], 'status'), 'path_limit');
  assert.equal(attrFirst(readGraphPath(null, [policy, first, second, third], probe).add[0], 'status'), 'path_unavailable');
  assert.equal(attrFirst(run(graph, [policy, second, first, third]).add[0], 'status'), 'path_invalid');
});
