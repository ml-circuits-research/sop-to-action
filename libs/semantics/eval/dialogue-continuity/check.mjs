import assert from 'node:assert/strict';
import { attrFirst, attrValues } from '../../../kernel/src/sop.mjs';

export const of = (wires, type) => wires.filter(wire => wire.type === type);
export const field = (wire, key) => attrFirst(wire, key);
export const ordered = values => [...values].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
const normalized = value => value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ');

export function checkContext(result, earlier, history = 'all') {
  const messages = of(result.context, 'dialogue.message');
  const admitted = earlier.filter(wire => history === 'all' || field(wire, 'speaker') === history);
  assert.deepEqual(messages, admitted, 'exact recorded prefix and speaker attribution');
  const ids = new Set(result.semantics.initial.map(wire => wire.id));
  assert.ok(result.context.every(wire => ids.has(wire.id)), 'prefix available at semantic stage boundary');
  const circuits = of(result.context, 'dialogue.circuit');
  assert.deepEqual(ordered(circuits.map(wire => wire.id)), ordered(messages.flatMap(wire => attrValues(wire, 'circuit'))),
    'all prior stage circuits actually reach the semantic boundary');
  for (const circuit of circuits) {
    const message = messages.find(wire => wire.id === field(circuit, 'message'));
    assert.ok(message, 'circuit has an earlier recorded message owner');
    assert.ok(attrValues(message, 'circuit').includes(circuit.id), 'message points back to its circuit');
  }
  return { messages, circuits };
}

export function inspect(result, conversation) {
  const { semantics } = result;
  const byId = new Map(semantics.wires.map(wire => [wire.id, wire]));
  const candidates = of(semantics.outputs, 'sem.reference_candidate');
  const historyCandidates = candidates.filter(wire => field(wire, 'origin') === 'dialogue_topic');
  const current = of(semantics.initial, 'turn.input')[0];
  const text = field(current, 'text');
  const mentions = of(semantics.outputs, 'sem.mention');
  const states = of(semantics.outputs, 'sem.resolution_state');
  const exact = (span, sourceText) => {
    const start = Number(field(span, 'start'));
    const end = Number(field(span, 'end'));
    return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start
      && end <= sourceText.length && sourceText.slice(start, end) === field(span, 'text');
  };
  for (const mention of mentions) {
    const span = byId.get(field(mention, 'span'));
    assert.equal(field(mention, 'turn'), current.id, 'current mention turn');
    assert.equal(field(span, 'turn'), current.id, 'current span turn');
    assert.equal(field(span, 'source'), field(mention, 'nominal'), 'current nominal origin');
    assert.ok(exact(span, text), 'current span matches unmodified user text');
    assert.equal(normalized(field(span, 'text')), normalized(field(mention, 'token')), 'current mention surface');
  }
  const phrases = [...of(semantics.outputs, 'sem.nominal_phrase'), ...of(semantics.outputs, 'sem.tentative_nominal_phrase')];
  for (const phrase of phrases) {
    assert.equal(field(phrase, 'turn'), current.id, 'nominal belongs to current turn');
    assert.ok(exact(phrase, text), 'nominal phrase has exact current source scope');
    const root = byId.get(field(phrase, 'root'));
    const governor = byId.get(field(phrase, 'governor'));
    const role = field(phrase, 'role');
    assert.equal(root?.type, 'syntax.nominal');
    assert.ok(attrValues(governor, role === 'relation_target' ? 'to' : role).includes(root.id), 'nominal role has its actual governor');
    for (const id of attrValues(phrase, 'span')) {
      const span = byId.get(id);
      assert.equal(field(span, 'turn'), current.id);
      assert.ok(exact(span, text), 'nominal component span');
      assert.ok(Number(field(span, 'start')) >= Number(field(phrase, 'start')) &&
        Number(field(span, 'end')) <= Number(field(phrase, 'end')), 'component contained in nominal phrase');
    }
  }
  const supplied = of(semantics.outputs, 'sem.supplied_directive');
  for (const directive of supplied) {
    const passage = byId.get(field(directive, 'passage'));
    const clause = byId.get(field(directive, 'clause'));
    const verb = byId.get(field(directive, 'verb_span'));
    assert.equal(field(directive, 'turn'), current.id);
    assert.equal(passage?.type, 'turn.passage');
    assert.equal(field(passage, 'turn'), current.id);
    assert.ok(exact(passage, text), 'directive passage is exact');
    assert.equal(clause?.type, 'syntax.clause');
    assert.ok(exact(verb, text), 'directive verb is exact');
    assert.equal(field(verb, 'source'), clause.id);
    assert.equal(field(verb, 'turn'), current.id);
    assert.equal(normalized(field(verb, 'text')), normalized(field(directive, 'verb')));
    assert.ok(Number(field(verb, 'end')) <= Number(field(passage, 'directive_end')), 'directive precedes supplied passage');
  }
  const answerObligations = of(semantics.outputs, 'sem.answer_obligation');
  for (const obligation of answerObligations) {
    assert.equal(field(obligation, 'turn'), current.id);
    for (const id of [...attrValues(obligation, 'span'), field(obligation, 'boundary')]) {
      const span = byId.get(id);
      assert.equal(field(span, 'turn'), current.id);
      assert.ok(exact(span, text), 'response constraint is attested in current turn');
    }
  }
  const contextual = historyCandidates.map(candidate => {
    const evidence = result.context.find(wire => wire.id === field(candidate, 'evidence'));
    assert.equal(evidence?.type, 'dialogue.history_topic', 'history candidate has an admitted typed topic');
    const owner = result.context.find(wire => wire.id === field(evidence, 'message'));
    const circuit = result.context.find(wire => wire.id === field(evidence, 'circuit'));
    assert.equal(owner?.type, 'dialogue.message');
    assert.equal(circuit?.type, 'dialogue.circuit');
    assert.equal(field(circuit, 'message'), owner.id);
    assert.ok(Number(field(owner, 'position')) < Number(field(result.message, 'position')), 'no current or future assistant witness');
    assert.equal(field(evidence, 'entity'), field(candidate, 'entity'), 'no changed entity');
    const source = conversation.resolve(field(evidence, 'source_id'));
    assert.equal(source?.type, 'sem.dialogue_topic', 'candidate ultimately links to a produced semantic topic');
    assert.equal(field(source, 'entity'), field(candidate, 'entity'), 'entity preserved from source stage');
    const archive = conversation.readCircuit(circuit.id);
    assert.equal(archive?.name, 'syntax_to_semantics');
    assert.ok(archive.outputs.some(wire => wire.id === source.id), 'topic was an actual historical next-stage output');
    const span = conversation.resolve(field(source, 'span'));
    assert.equal(field(span, 'turn'), field(source, 'turn'));
    assert.equal(field(span, 'source'), field(source, 'nominal'));
    const sourceSpans = attrValues(source, 'dependent_span').map(id => conversation.resolve(id)).concat(span);
    const ownerText = field(owner, 'text');
    for (const sourceSpan of sourceSpans) {
      assert.equal(field(sourceSpan, 'turn'), field(source, 'turn'));
      assert.equal(field(sourceSpan, 'source'), field(source, 'nominal'));
      assert.ok(exact(sourceSpan, ownerText), 'historical topic has an exact source span in its owner message');
    }
    assert.equal(sourceSpans.map(sourceSpan => field(sourceSpan, 'text')).join(' '), field(source, 'entity'));
    const clause = conversation.resolve(field(source, 'clause'));
    assert.equal(clause?.type, 'syntax.clause');
    assert.equal(field(source, 'role'), field(evidence, 'role'));
    const sourceRole = field(source, 'role') === 'request_object' ? 'complement' : 'subject';
    assert.equal(field(clause, sourceRole), field(source, 'nominal'));

    const mention = byId.get(field(candidate, 'mention'));
    assert.equal(mention?.type, 'sem.mention', 'candidate has a current mention');
    assert.equal(field(candidate, 'turn'), current.id);
    assert.equal(field(candidate, 'span'), field(mention, 'span'));
    const licenses = of(semantics.wires, 'sem.candidate_license').filter(wire =>
      field(wire, 'candidate') === candidate.id && field(wire, 'mention') === mention.id);
    assert.equal(licenses.length, 1, 'candidate requires a license');
    const state = states.find(wire => field(wire, 'mention') === mention.id);
    const basis = byId.get(field(state, 'basis'));
    assert.ok(attrValues(basis, 'candidate').includes(candidate.id), 'candidate is present in resolution basis');
    assert.equal(field(state, 'reference'), undefined, 'contextual candidate does not authorize a verified binding');
    assert.ok(['candidate_only', 'ambiguous'].includes(field(state, 'status')), 'uncertainty is explicit');

    return { entity: field(candidate, 'entity'), speaker: field(owner, 'speaker'), round: Number(field(owner, 'round')),
      mention: field(mention, 'token'), role: field(mention, 'role'), state: field(state, 'status'),
      witness: field(evidence, 'role') };
  });
  assert.equal(of(semantics.outputs, 'sem.reference').length, 0, 'gate inputs contain no verified external focus');
  return { candidates, contextual, mentions, states, phrases, supplied, answerObligations };
}
