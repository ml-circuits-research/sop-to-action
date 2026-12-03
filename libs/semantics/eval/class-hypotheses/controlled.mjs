import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { projectNativeSemanticTurn } from '../../src/native-session.mjs';
import { preserveSemanticGoals } from '../../../planning/src/goal-preservation.mjs';
import { replay } from './replay.mjs';

const [basePolicy] = parseSop(readFileSync(new URL('../../../../knowledge/stages/class-hypotheses/policy.sop', import.meta.url), 'utf8'));
const policy = { ...basePolicy, attrs: { ...basePolicy.attrs, source: ['fixture'], type_predicate: ['"urn:fixture:kind"'],
  disjoint_source: ['fixture_constraints'], disjoint_predicate: ['"urn:fixture:incompatible"'] } };

const { makeWire } = new Circuit();
const type = field(policy, 'type_predicate');
const source = field(policy, 'source');
const target = 'urn:fixture:target';
const one = 'urn:fixture:class1';
const two = 'urn:fixture:class2';
const base = 'urn:fixture:base';
const features = [['urn:fixture:marker1', 'urn:fixture:value1'], ['urn:fixture:marker2', 'urn:fixture:value2']];
let index = 0;
const edge = (subject, predicate, object, release = source) => makeWire('edge.' + (++index), 'kb.edge', {
  subject, predicate, object, source: release, source_id: 'urn:fixture:evidence:' + index,
}, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' });
const observations = features.map(([predicate, object]) => edge(target, predicate, object));
const peer = id => 'urn:fixture:peer' + id;
const edges = [peer(1), peer(2)].flatMap(subject => [
  ...features.map(([predicate, object]) => edge(subject, predicate, object)),
  edge(subject, type, one), edge(subject, type, two),
]);
edges.push(edge(peer(1), type, one));
const known = edge(target, type, base);
const exclusion = edge(two, field(policy, 'disjoint_predicate'), base, field(policy, 'disjoint_source'));
const wrongExclusion = edge(two, field(policy, 'disjoint_predicate'), base, 'foreign');
const disjointOptions = edge(one, field(policy, 'disjoint_predicate'), two, field(policy, 'disjoint_source'));
const scenarios = [
  { name: 'two independent peer supports and competing classes', context: observations, peers: edges, expected: [one, two] },
  { name: 'removed observed anchor', context: observations.slice(0, 1), peers: edges, expected: [] },
  { name: 'duplicate observations count as one anchor', context: [
    observations[0], edge(target, ...features[0]),
  ], peers: edges, expected: [] },
  { name: 'foreign target feature is excluded', context: [
    observations[0], edge(target, ...features[1], 'foreign'),
  ], peers: edges, expected: [] },
  { name: 'removed independent support despite duplicate assertions', context: observations,
    peers: edges.filter(row => field(row, 'subject') === peer(1)), expected: [] },
  { name: 'foreign peer support', context: observations, peers: edges.map(row => field(row, 'subject') === peer(2)
    ? { ...row, attrs: { ...row.attrs, source: ['foreign'] } } : row), expected: [] },
  { name: 'known disjoint class', context: [...observations, known, exclusion], peers: edges, expected: [one] },
  { name: 'foreign disjointness cannot exclude', context: [...observations, known, wrongExclusion], peers: edges, expected: [one, two] },
  { name: 'incompatible inferred alternatives remain provisional', context: [...observations, disjointOptions],
    peers: edges, expected: [one, two] },
  { name: 'already captured class stays evidence', context: [...observations, edge(target, type, one)], peers: edges, expected: [two] },
];

const native = parseSop(`
@current dialogue.current speaker=user position=1
@q syntax.clause form=interrogative verb="is" subject=$wh complement=$topic
@wh syntax.nominal head="What"
@topic syntax.nominal head="Example"
`);
const canonicalA2 = projectNativeSemanticTurn(native).circuit;
const canonicalA3 = preserveSemanticGoals(canonicalA2).circuit;
const receipts = scenarios.map(({ name, context, peers, expected }) => {
  const store = openKnowledgeStore({ storage: 'memory', edges: peers });
  store.incomingPeerSubjects = (object, predicate, { requiredPredicate, source, scanLimit }) => store
    .neighbors(object, { predicate, source, incoming: true, limit: Math.min(scanLimit, 100) })
    .map(edge => field(edge, 'subject')).filter(subject => store.neighbors(subject, {
      predicate: requiredPredicate, source, limit: 1,
    }).length);
  try {
    const row = replay({ subject: target, source, evidence: context, policy, store });
    assert.deepEqual(row.hypotheses, expected, name);
    return { name, hypotheses: row.hypotheses, reads: row.reads };
  } finally {
    store.close();
  }
});
const replayA2 = projectNativeSemanticTurn(native).circuit;
assert.deepEqual(replayA2.wires, canonicalA2.wires);
assert.deepEqual(preserveSemanticGoals(replayA2).circuit.wires, canonicalA3.wires);
console.log(JSON.stringify({ cases: receipts, canonicalA2Equal: true, canonicalA3Equal: true }, null, 2));
