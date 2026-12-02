import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const syntax = (modifiers, format = 'letter') => [
  '@directive syntax.clause form=imperative verb="Draft" complement=$document',
  '@document syntax.nominal dependent="a" ' + modifiers.map(word => 'dependent="' + word + '"').join(' ') + ' head="' + format + '"',
  '@recipient syntax.nominal head="Zoë"',
  '@address syntax.relation marker="to" from=$directive to=$recipient',
  '@purpose syntax.relation marker="to" from=$directive to=$act',
  '@act syntax.clause form=nonfinite verb="request" complement=$object',
  '@object syntax.nominal dependent="a" head="map"',
].join('\n');

test('requested register selects an action-specific layout through a traceable policy', async t => {
  const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: { name: 'fixture' } });
  t.after(() => app.close());
  for (const [modifiers, format, allowed] of [
    [['formal'], 'letter', true], [['professional'], 'email', true],
    [['formal'], 'note', false], [['friendly'], 'letter', false],
    [['confidential', 'formal'], 'letter', false],
  ]) {
    const text = 'Draft a ' + modifiers.join(' ') + ' ' + format + ' to Zoë to request a map.';
    const { circuit, reply, meta } = await app.createSession().turn(text, { syntaxSopOverride: syntax(modifiers, format) });
    if (!allowed) {
      assert.equal(meta.status, 'document_unavailable', text);
      assert.equal(circuit.byType('tool.template_result').length, 0, text);
      continue;
    }
    const [proof] = circuit.byType('plan.document_register');
    const role = circuit.get(attrFirst(proof, 'role'));
    assert.equal(attrFirst(role, 'value'), modifiers[0]);
    assert.equal(attrFirst(proof, 'action'), circuit.byType('plan.document_act')[0].id);
    assert.equal(attrFirst(proof, 'policy'), 'register.formal_request');
    const [step] = circuit.byType('plan.document_act_step');
    assert.equal(attrFirst(step, 'register_source'), proof.id);
    assert.equal(attrFirst(circuit.get(attrFirst(step, 'layout')), 'register'), 'formal');
    const header = format === 'letter' ? 'Dear Zoë,' : 'To: Zoë';
    assert.equal(reply, header + '\n\nI am writing to request a map. Thank you for considering my request.');
  }
});
