import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { type as execution } from '../../../execution/eval/native-observations/oracle.mjs';
import { sentenceQuality } from './surface.mjs';

export const type = {
  template: 'cnl.native_template', reply: 'cnl.native_reply', sentence: 'cnl.native_sentence', slot: 'cnl.native_slot', label: 'cnl.native_label',
};

function exact(actual, expected, message) {
  assert.equal(new Set(actual).size, actual.length, 'Duplicate ' + message);
  assert.deepEqual(new Set(actual), new Set(expected), message);
}
const policy = parseSop(readFileSync(new URL('../../../../knowledge/stages/native-realization/catalog.sop', import.meta.url), 'utf8'))
  .filter(wire => wire.type === type.template);

const byType = (wires, type) => wires.filter(wire => wire.type === type);

function witness(index, wire, slot, expected) {
  const target = index.get(field(wire, slot));
  assert.equal(target?.type, expected, 'Wrong ' + slot + ' witness');
  return target;
}

function inspectLabels(input, labels, names) {
  const permitted = new Set(byType(input, execution.value).flatMap(value => ['subject', 'object'].map(key => field(value, key))));
  const receipts = new Map();
  for (const label of labels) {
    const iri = field(label, 'iri');
    assert.ok(permitted.has(iri), 'Display label for an unrelated entity');
    assert.ok(!receipts.has(iri), 'Duplicate label receipt');
    assert.equal(field(label, 'provider'), 'knowledge_store_display_label');
    const status = field(label, 'status');
    if (status === 'found') assert.equal(field(label, 'label'), names.get(iri), 'Invented label');
    else {
      assert.ok(['missing', 'unavailable', 'budget_exceeded'].includes(status), 'Unexpected label status');
      assert.equal(field(label, 'label'), undefined);
    }
    receipts.set(iri, label);
  }
  return receipts;
}

function explicitSubject(index, source, scope) {
  const matches = attrValues(source, 'evidence').map(id => index.get(id)).map(evidence => {
    const receipt = witness(index, evidence, 'receipt', 'sem.native_relation_receipt');
    const request = witness(index, evidence, 'request', 'sem.native_relation_request');
    if (field(receipt, 'request') === request.id && field(receipt, 'status') === 'supported'
      && field(receipt, 'subject') === field(source, 'subject') && field(request, 'scope') === scope.id
      && field(request, 'origin') === 'explicit') return request;
    return undefined;
  }).filter(Boolean);
  return new Set(matches.map(wire => field(wire, 'label'))).size === 1 ? matches : [];
}

function checkObservation(index, slots, source, sentence, names, labels, requireLabels) {
  const scope = index.get(field(index.get(field(source, 'destination')), 'scope'));
  const lexeme = witness(index, scope, 'lexeme', 'relation.lexeme');
  assert.equal(field(lexeme, 'predicate'), field(source, 'predicate'));
  const terms = new Map(slots.map(slot => [field(slot, 'name'), slot]));
  const expected = ['relation'];
  const relation = terms.get('relation');
  assert.equal(field(relation, 'witness'), lexeme.id, 'Wrong relation provenance');
  assert.equal(field(relation, 'label'), undefined);
  assert.equal(field(relation, 'value'), field(lexeme, 'head'));
  const text = field(sentence, 'text');
  const lookups = new Set();
  for (const key of ['subject', 'object']) {
    const iri = field(source, key);
    const label = labels.get(iri);
    assert.ok(label, 'Missing display lookup receipt');
    lookups.add(label.id);
    assert.ok(!text.includes(iri), 'Opaque identifier leaked into the response');
    const slot = terms.get(key);
    const found = field(label, 'status') === 'found';
    if (requireLabels && names.has(iri)) assert.ok(found, 'Known display label omitted');
    if (found) {
      assert.ok(slot, 'Omitted a grounded display label');
      assert.equal(field(slot, 'witness'), source.id, 'Wrong entity provenance');
      assert.equal(field(slot, 'label'), label.id, 'Wrong entity label owner');
      assert.equal(field(slot, 'value'), field(label, 'label'), 'Changed captured display term');
      expected.push(key);
    } else if (key === 'subject' && explicitSubject(index, source, scope).length) {
      assert.ok(slot, 'Omitted the explicit scoped subject name');
      const requests = explicitSubject(index, source, scope);
      assert.ok(requests.some(request => request.id === field(slot, 'witness')), 'Wrong subject request witness');
      assert.equal(field(slot, 'value'), field(requests[0], 'label'), 'Changed the explicit subject name');
      expected.push(key);
    } else {
      assert.ok(!slot, 'Rendered an unsupported entity name');
      assert.match(text, key === 'object' ? /(?:value|name).*(?:unnamed|no (?:display )?name|not (?:named|available)|unavailable)|unnamed.*value|don[’']t have (?:a display name|names?).*value/iu
        : /unnamed subject|subject.*(?:unnamed|no (?:display )?name|unavailable|can[’']t name)|don[’']t have names? for the subject/iu, 'Missing explicit unnamed ' + key);
    }
  }
  exact([...terms.keys()], expected, 'Missing or extra observation slot');
  exact(attrValues(sentence, 'label'), [...lookups], 'Captured display witness inventory');
  return { unnamedValue: !terms.has('object'), unnamedSubject: !terms.has('subject') };
}

export function evidenceView(input, names) {
  const index = new Map(input.map(wire => [wire.id, wire]));
  const groups = new Map();
  const values = byType(input, execution.value).map(source => {
    const obligation = field(source, 'obligation');
    if (!groups.has(obligation)) groups.set(obligation, 'goal ' + (groups.size + 1));
    const scope = index.get(field(index.get(field(source, 'destination')), 'scope'));
    const relation = index.get(field(scope, 'lexeme'));
    return {
      scope: groups.get(obligation),
      subject: field(source, 'subject'), explicitSubject: explicitSubject(index, source, scope).map(wire => field(wire, 'label'))[0], subjectLabel: names.get(field(source, 'subject')),
      relation: field(relation, 'head'), value: field(source, 'object'), valueLabel: names.get(field(source, 'object')),
    };
  });
  const outstanding = byType(input, execution.disposition).filter(row => field(row, 'status') !== 'projected')
    .map(row => {
      const obligation = field(row, 'obligation');
      if (!groups.has(obligation)) groups.set(obligation, 'goal ' + (groups.size + 1));
      const goal = index.get(obligation);
      const candidate = index.get(field(goal, 'candidate'));
      return { scope: groups.get(obligation), state: field(row, 'status'), reason: field(row, 'reason'),
        predicate: candidate ? field(candidate, 'observed_verb') : undefined };
    });
  return { execution: field(byType(input, execution.receipt)[0], 'status'), values, outstanding };
}

export function verifyRealization(input, result, { names = new Map(), requireLabels = false } = {}) {
  const index = new Map(input.map(wire => [wire.id, wire]));
  const output = new Map(result.circuit.wires.map(wire => [wire.id, wire]));
  assert.equal(index.size, input.length);
  assert.equal(output.size, result.circuit.wires.length);
  for (const wire of input) assert.deepEqual(output.get(wire.id), wire, 'Modified an incoming wire');
  const additions = result.circuit.wires.filter(wire => !index.has(wire.id));
  for (const wire of additions)
    assert.ok(Object.values(type).includes(wire.type), 'Unexpected new fact or operation');
  const [reply, ...others] = byType(additions, type.reply);
  assert.ok(reply && !others.length);
  assert.deepEqual(result.reply, reply);
  for (const [key, value] of [['sentences', type.sentence], ['slots', type.slot], ['labels', type.label]]) {
    assert.deepEqual(result[key], byType(additions, value));
  }
  const [receipt] = byType(input, execution.receipt);
  const values = byType(input, execution.value);
  const pending = byType(input, execution.disposition).filter(row => field(row, 'status') !== 'projected');
  const expected = [...values, ...pending];
  if (!expected.length) expected.push(receipt);
  const display = inspectLabels(input, result.labels, names);
  assert.equal(field(reply, 'execution'), receipt.id, 'Wrong execution receipt');
  assert.equal(field(reply, 'turn'), field(receipt, 'turn'), 'Wrong reply turn');
  assert.equal(field(reply, 'status'), field(receipt, 'status'));
  assert.equal(result.status, field(receipt, 'status'));
  exact(attrValues(reply, 'sentence'), result.sentences.map(wire => wire.id), 'Reply sentence ownership');
  exact(result.sentences.map(sentence => field(sentence, 'source')), expected.map(wire => wire.id), 'Sentence source inventory');
  const texts = [];
  const used = [];
  const templates = new Set();
  const metrics = { sentenceShaped: 0, opaqueTerms: 0, evidenceVisible: 0, uncertaintyVisible: 0, unnamedValues: 0, unnamedSubjects: 0 };
  for (const id of attrValues(reply, 'sentence')) {
    const sentence = output.get(id);
    const source = index.get(field(sentence, 'source'));
    assert.equal(field(sentence, 'obligation'), field(source, 'obligation'), 'Sentence attributed to a different goal');
    const text = field(sentence, 'text');
    assert.ok(typeof text === 'string' && text.trim().length > 0);
    texts.push(text);
    const slots = attrValues(sentence, 'slot').map(id => {
      const slot = output.get(id);
      assert.equal(slot?.type, type.slot);
      assert.equal(field(slot, 'source'), source.id, 'Wrong slot source');
      used.push(slot.id);
      return slot;
    });
    const template = witness(output, sentence, 'template', type.template);
    templates.add(template.id);
    assert.ok(policy.some(allowed => JSON.stringify(allowed.attrs) === JSON.stringify(template.attrs)), 'Unlicensed surface template');
    const kind = { [execution.value]: 'observation', [execution.disposition]: 'disposition', [execution.receipt]: 'receipt' }[source.type];
    assert.equal(field(template, 'kind'), kind);
    assert.equal(field(sentence, 'section'), { observation: '1', disposition: '2', receipt: '3' }[kind]);
    for (const key of ['status', 'reason']) {
      if (field(template, key)) assert.equal(field(template, key), field(source, key) ?? 'projected');
    }
    const terms = new Map(slots.map(slot => [field(slot, 'name'), field(slot, 'value')]));
    exact([...terms.keys()], attrValues(template, 'field'), 'Declared surface slots');
    const expression = field(template, 'pattern').replace(/\{([^{}]+)\}/gu, (_, key) => {
      assert.ok(terms.has(key), 'Unbound surface term');
      return terms.get(key);
    });
    assert.equal(text, expression, 'Surface changed or added an unsupported claim');
    if (source.type === execution.value) {
      const { unnamedValue, unnamedSubject } = checkObservation(index, slots, source, sentence, names, display, requireLabels);
      metrics.unnamedValues += Number(unnamedValue);
      metrics.unnamedSubjects += Number(unnamedSubject);
    }
    if (source.type === execution.disposition) {
      const lower = index.get(field(source, 'lowering'));
      const refinement = index.get(field(lower, 'refinement'));
      exact(attrValues(sentence, 'blocker'), attrValues(refinement, 'blocker'), 'Pending blocker scope changed');
      const obligation = index.get(field(source, 'obligation'));
      if (field(template, 'refinement')) assert.equal(field(template, 'refinement'), field(obligation, 'refinement'));
      for (const slot of slots) {
        const candidate = witness(index, obligation, 'candidate', 'sem.syntax_goal_candidate');
        assert.equal(field(slot, 'witness'), candidate.id);
        assert.equal(field(slot, 'name'), 'predicate');
        assert.equal(field(slot, 'value'), field(candidate, 'observed_verb'));
      }
    }
    const quality = sentenceQuality(text);
    assert.ok(!quality.completionClaim, 'Surface claims an action completed');
    assert.ok(!quality.completenessClaim, 'Surface claims evidence is exhaustive');
    if (source.type !== execution.value) {
      assert.ok(quality.uncertaintyVisible, 'No visible indication of unresolved state');
      metrics.uncertaintyVisible++;
    } else metrics.evidenceVisible += Number(quality.evidenceVisible);
    metrics.opaqueTerms += quality.opaqueTerms.length;
    metrics.sentenceShaped += Number(quality.sentenceShaped);
  }
  exact(used, result.slots.map(slot => slot.id), 'Sentence slot inventory');
  exact([...templates], byType(additions, type.template).map(wire => wire.id), 'Active template inventory');
  assert.equal(result.text, texts.join('\n'), 'Response text diverges from witnessed sentences');
  assert.equal(result.text, field(reply, 'text'), 'Reply text diverges from witnessed sentences');
  return { ...metrics, repeatedSentences: texts.length - new Set(texts).size, text: result.text, status: result.status, values: values.length, pending: pending.length,
    sentences: texts.length, displayLabels: result.labels.length, multiValue: new Set(values.map(row => field(row, 'invocation'))).size < values.length,
    mixed: result.status === 'mixed' };
}
