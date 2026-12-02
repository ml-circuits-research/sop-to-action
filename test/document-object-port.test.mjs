import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const directive = [
  '@draft syntax.clause form=imperative verb="Draft" complement=$document',
  '@document syntax.nominal dependent="a" head="letter"',
  '@address syntax.relation marker="to" from=$draft to=$recipient',
  '@recipient syntax.nominal head="Zoë"',
];
const direct = [
  '@purpose syntax.relation marker="to" from=$draft to=$request',
  '@request syntax.clause form=nonfinite verb="request" complement=$object',
];
const prepositional = [
  '@purpose syntax.relation from=$document to=$request',
  '@request syntax.clause form=nonfinite verb="asking"',
  '@object_port syntax.relation marker="for" from=$request to=$object',
];
const bare = '@object syntax.nominal dependent="a" head="copy"';
const qualifier = [
  '@qualifier syntax.relation marker="of" from=$object to=$invoice',
  '@invoice syntax.nominal dependent="the" head="invoice"',
];
const nested = [
  '@nested syntax.relation marker="for" from=$invoice to=$month',
  '@month syntax.nominal head="January"',
];

function request(mode, suffix, options = {}) {
  const action = options.action ?? (mode === 'direct' ? direct : prepositional);
  const opening = options.opening ?? directive;
  const purpose = options.purpose ?? (mode === 'direct' ? 'to request' : 'asking for');
  return {
    text: options.text ?? `Draft a letter to Zoë ${purpose} ${suffix}.`,
    sop: [...opening, ...action, options.object ?? bare, ...(options.links ?? [])].join('\n'),
  };
}

const cases = [
  ['direct bare', request('direct', 'a copy'), true, 'a copy'],
  ['prepositional bare', request('prep', 'a copy'), true, 'a copy', 'object_port'],
  ['direct qualified', request('direct', 'a copy of the invoice', { links: qualifier }),
    true, 'a copy of the invoice', undefined, ['qualifier']],
  ['prepositional qualified', request('prep', 'a copy of the invoice', { links: qualifier }),
    true, 'a copy of the invoice', 'object_port', ['qualifier']],
  ['direct nested qualifiers', request('direct', 'a copy of the invoice for January', { links: [...qualifier, ...nested] }),
    true, 'a copy of the invoice for January', undefined, ['qualifier', 'nested']],
  ['prepositional nested qualifiers', request('prep', 'a copy of the invoice for January', { links: [...qualifier, ...nested] }),
    true, 'a copy of the invoice for January', 'object_port', ['qualifier', 'nested']],
  ['qualifier preserves source whitespace', request('direct', 'a copy of the\t invoice', { links: qualifier }),
    true, 'a copy of the\t invoice', undefined, ['qualifier']],
  ['qualified object not first in wire order', request('direct', 'a copy of the invoice', {
    links: [...qualifier].reverse(),
  }), true, 'a copy of the invoice', undefined, ['qualifier']],
  ['ambiguous purpose', request('direct', 'a copy of the invoice', {
    action: [direct[0] + ' attachment=ambiguous', direct[1]], links: qualifier,
  }), false],
  ['ambiguous object preposition', request('prep', 'a copy', {
    action: [...prepositional.slice(0, 2), prepositional[2] + ' attachment=ambiguous'],
  }), false],
  ['missing direct complement', request('direct', 'a copy', {
    action: [direct[0], direct[1].replace(' complement=$object', '')],
  }), false],
  ['wrong prepositional marker', request('prep', 'a copy', {
    purpose: 'asking about', action: [...prepositional.slice(0, 2), prepositional[2].replace('"for"', '"about"')],
  }), false],
  ['missing prepositional object role', request('prep', 'a copy', {
    purpose: 'asking about', action: [...prepositional.slice(0, 2)],
  }), false],
  ['unresolved bare object', request('direct', 'them', { object: '@object syntax.nominal head="them"' }), true],
  ['unresolved qualifier determiner', request('direct', 'a copy of their invoice', {
    links: [qualifier[0], qualifier[1].replace('"the"', '"their"')],
  }), true],
  ['unsupported qualifier marker', request('prep', 'a copy unlike the invoice', {
    links: [qualifier[0].replace('"of"', '"unlike"'), qualifier[1]],
  }), true],
  ['punctuation interrupts qualifier adjacency', request('direct', 'a copy, of the invoice', { links: qualifier }), true],
  ['qualifier precedes its owning nominal', request('direct', 'of the invoice a copy', { links: qualifier }), true],
  ['qualifier belongs to request predicate', request('direct', 'a copy of the invoice', {
    links: [qualifier[0].replace('from=$object', 'from=$request'), qualifier[1]],
  }), false],
  ['negated request predicate', request('direct', 'a copy', {
    purpose: 'to not request', action: [direct[0], direct[1] + ' negation="not"'],
  }), false],
  ['negated qualifier', request('prep', 'a copy not of the invoice', {
    links: [qualifier[0] + ' negation="not"', qualifier[1]],
  }), true],
  ['coordination supplies two objects', request('direct', 'a copy and the invoice', {
    action: [direct[0], direct[1].replace('complement=$object', 'complement=$coordination')],
    links: [qualifier[1], '@coordination syntax.coordination conjunct=$object conjunct=$invoice conjunction="and"'],
  }), false],
  ['quoted directive', request('direct', 'a copy', { text: '“Draft a letter to Zoë to request a copy.”' }), false],
  ['source does not align to qualifier', request('direct', 'a copy of the receipt', { links: qualifier }), true],
  ['additional obligation', request('direct', 'a copy and send it', {
    links: [
      '@send syntax.clause form=imperative verb="send" complement=$it',
      '@it syntax.nominal head="it"',
      '@coordination syntax.coordination conjunct=$draft conjunct=$send conjunction="and"',
    ],
  }), true, 'a copy', undefined, [], false],
  ['two predicate attachments compete', request('direct', 'a copy', {
    links: ['@competing syntax.relation from=$document to=$request'],
  }), false],
];

for (const [label, fixture, hasPort, expectedObject, objectRelation, qualifierRelations = [], delivered = Boolean(expectedObject)] of cases) {
  test(`document request port regression: ${label}`, async () => {
    const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: { name: 'syntax-regression' } });
    try {
      const { circuit, reply, meta } = await app.createSession().turn(fixture.text, { syntaxSopOverride: fixture.sop });
      const ports = circuit.byType('ground.document_object_port');
      const actions = circuit.byType('plan.document_act');
      assert.equal(ports.length, Number(hasPort));
      if (hasPort) {
        assert.deepEqual(['predicate', 'evidence', 'object_source'].map(key => attrFirst(ports[0], key)),
          ['request', 'purpose', 'object']);
      }
      assert.equal(actions.length, Number(Boolean(expectedObject)));
      if (!delivered) {
        for (const type of ['plan.document_act_ready', 'plan.document_act_step', 'plan.document_step',
          'tool.template_render', 'tool.template_result', 'session.artifact']) {
          assert.equal(circuit.byType(type).length, 0, type);
        }
      }
      if (!expectedObject) return;

      const [port] = ports;
      const [action] = actions;
      assert.equal(attrFirst(port, 'object_relation'), objectRelation);
      for (const key of ['goal', 'act', 'predicate', 'evidence', 'object_source', 'object_relation']) {
        assert.equal(attrFirst(action, key), attrFirst(port, key), key);
      }
      assert.equal(attrFirst(action, 'object'), expectedObject);
      assert.deepEqual(attrValues(action, 'object_qualifier'), qualifierRelations);
      const phraseId = attrFirst(action, 'object_phrase');
      assert.equal(Boolean(phraseId), Boolean(qualifierRelations.length));
      if (phraseId) {
        const phrase = circuit.byType('sem.nominal_phrase').find(wire => wire.id === phraseId);
        assert.equal(attrFirst(phrase, 'root'), attrFirst(action, 'object_source'));
        assert.equal(attrFirst(phrase, 'text'), expectedObject);
        assert.deepEqual(attrValues(phrase, 'relation'), qualifierRelations);
        assert.deepEqual(attrValues(action, 'object_qualifier_nominal'), attrValues(phrase, 'nominal').slice(1));
        assert.equal(fixture.text.slice(Number(attrFirst(phrase, 'start')), Number(attrFirst(phrase, 'end'))), expectedObject);
      }

      if (!delivered) return;
      const [ready] = circuit.byType('plan.document_act_ready');
      const [step] = circuit.byType('plan.document_act_step');
      const [invocation] = circuit.byType('tool.template_render');
      const [result] = circuit.byType('tool.template_result');
      const [cnl] = circuit.byType('chat.reply');
      const [artifact] = circuit.byType('session.artifact');
      assert.equal(meta.status, 'document_composed');
      assert.equal(attrFirst(ready, 'action'), action.id);
      assert.equal(attrFirst(step, 'ready'), ready.id);
      assert.equal(attrFirst(invocation, 'source'), step.id);
      assert.equal(attrFirst(result, 'invocation'), invocation.id);
      assert.equal(attrFirst(cnl, 'source'), result.id);
      assert.equal(attrFirst(artifact, 'evidence_id'), result.id);
      assert.equal(attrFirst(artifact, 'text'), reply);
      assert.equal(reply, `Dear Zoë,\n\nI am writing to request ${expectedObject}.`);
    } finally {
      await app.close();
    }
  });
}
