import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues } from '../../../kernel/src/sop.mjs';
import { projectClassHypotheses } from '../../experiments/class-hypotheses.mjs';

const { makeWire } = new Circuit();

export function replay({ subject, source, evidence, policy, store }) {
  const request = makeWire('class.request', 'sem.class_hypothesis_request', {
    subject, source, evidence: evidence.map(edge => edge.id),
  }, { subject: 'string', evidence: 'ref' });
  const input = new Circuit([request, ...evidence]);
  const before = structuredClone(input.wires);
  const reads = { reverse: 0, profiles: 0 };
  const knowledgeStore = { ...store,
    incomingPeerSubjects(...args) {
      reads.reverse++;
      return store.incomingPeerSubjects(...args);
    },
    neighbors(...args) {
      reads.profiles++;
      return store.neighbors(...args);
    },
  };
  let start = performance.now();
  const strict = projectClassHypotheses(input, { knowledgeStore, policy, modeId: 'mode.strict' });
  const strictMs = performance.now() - start;
  assert.equal(strict.hypotheses.length, 0);
  assert.deepEqual(reads, { reverse: 0, profiles: 0 });
  start = performance.now();
  const exploratory = projectClassHypotheses(input, { knowledgeStore, policy, modeId: 'mode.exploratory' });
  const exploratoryMs = performance.now() - start;
  assert.deepEqual(input.wires, before);
  for (const result of [strict, exploratory]) {
    assert.deepEqual(result.circuit.byType('kb.edge'), evidence);
  }
  for (const hypothesis of exploratory.hypotheses) {
    const support = attrValues(hypothesis, 'support').map(id => exploratory.circuit.get(id));
    assert.equal(field(hypothesis, 'request'), request.id);
    assert.equal(Number(field(hypothesis, 'supporting_peers')), new Set(support.map(wire => field(wire, 'peer'))).size);
    assert.equal(field(hypothesis, 'object'), undefined);
    for (const witness of support) {
      assert.equal(field(witness, 'source'), source);
      assert.equal(field(witness, 'request'), request.id);
      assert.equal(field(witness, 'class_iri'), field(hypothesis, 'class_iri'));
      assert.notEqual(field(witness, 'peer'), subject);
      const anchors = attrValues(witness, 'anchor').map(id => input.get(id));
      const actual = store.neighbors(field(witness, 'peer'), { source, limit: Number(field(policy, 'max_peer_edges')) });
      const byId = new Map(actual.map(edge => [field(edge, 'source_id'), edge]));
      const typeSources = attrValues(witness, 'type_source_id');
      assert.ok(typeSources.length);
      for (const id of typeSources) {
        assert.equal(field(byId.get(id), 'predicate'), field(policy, 'type_predicate'));
        assert.equal(field(byId.get(id), 'object'), field(hypothesis, 'class_iri'));
      }
      const peerAnchors = attrValues(witness, 'peer_anchor_source_id').map(id => byId.get(id));
      assert.ok(anchors.length >= Number(field(policy, 'min_shared_anchors')));
      for (const anchor of anchors) {
        assert.equal(field(anchor, 'subject'), subject);
        assert.equal(field(anchor, 'source'), source);
        assert.ok(peerAnchors.some(peerEdge => field(peerEdge, 'predicate') === field(anchor, 'predicate')
          && field(peerEdge, 'object') === field(anchor, 'object')));
      }
    }
  }
  return { hypotheses: exploratory.hypotheses.map(wire => field(wire, 'class_iri')), reads, strictMs, exploratoryMs };
}
