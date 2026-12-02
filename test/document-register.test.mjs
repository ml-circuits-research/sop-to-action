import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { interpolateCnlValue } from '../src/runtime/composition.mjs';

const syntax = (modifiers, format = 'letter') => [
  '@directive syntax.clause form=imperative verb="Draft" complement=$document',
  '@document syntax.nominal dependent="a" ' + modifiers.map(word => 'dependent="' + word + '"').join(' ') + ' head="' + format + '"',
  '@recipient syntax.nominal head="Zoë"',
  '@address syntax.relation marker="to" from=$directive to=$recipient',
  '@purpose syntax.relation marker="to" from=$directive to=$act',
  '@act syntax.clause form=nonfinite verb="request" complement=$object',
  '@object syntax.nominal dependent="a" head="map"',
].join('\n');

const shorten = [
  '@directive syntax.clause form=imperative verb="Shorten" complement=$object',
  '@object syntax.nominal head="it"',
].join('\n');

test('template components bind three arbitrary slots in output order with UTF-16 offsets', () => {
  const [template] = parseSop(
    '@components cnl.template status=test pattern="{lead}{third}{first}{second}"'
    + ' unit.first="[ {topic} ]" unit.second=" 🔑 {code}." unit.third="Dear {recipient},\\n\\n"'
    + ' field.first=topic field.second=code field.third=recipient'
    + ' budget.first=sentence budget.second=sentence budget.third=structural',
  );
  const bindings = new Map([['lead', '🦉 '], ['topic', 'R&D'], ['code', '{third}'], ['recipient', 'Zoë']]);
  const { value, units } = interpolateCnlValue(template, field => [bindings.get(field)]);
  assert.equal(value, '🦉 Dear Zoë,\n\n[ R&D ] 🔑 {third}.');
  assert.deepEqual(units.map(({ field }) => field), ['recipient', 'topic', 'code']);
  assert.deepEqual(units.map(({ start, end, text }) => value.slice(start, end)), units.map(({ text }) => text));
  assert.equal(units[0].start, 3);
  assert.equal(units[2].end, value.length);
});

test('template components reject missing, repeated, nested, or ambiguous bindings', () => {
  const base = '@locked cnl.template status=test pattern="{main}" unit.main="{object}" field.main=object budget.main=sentence';
  for (const text of [
    base.replace(' budget.main=sentence', ''),
    base.replace('pattern="{main}"', 'pattern="{main}{main}"'),
    base.replace('unit.main="{object}"', 'unit.main="{object}{main}"'),
    base + ' unit.extra="{object}" field.extra=object budget.extra=structural',
    base + ' field.main=object',
    base.replace('pattern="{main}"', 'pattern="{object}"'),
  ]) {
    const [template] = parseSop(text);
    assert.throws(() => interpolateCnlValue(template, () => ['a map']), /template/u);
  }
});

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

test('a formal request preserves its addressee and exact act within one sentence', async t => {
  const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: { name: 'fixture' } });
  t.after(() => app.close());
  const session = app.createSession();
  const origins = new Map();
  let prevLength = Infinity;
  const request = 'I am writing to request a map.';
  const prefix = 'Dear Zoë,\n\n';
  for (const [index, [text, syntaxSopOverride, status]] of [
    ['Draft a formal letter to Zoë to request a map.', syntax(['formal']), 'document_composed'],
    ['Shorten it to one sentence.', [
      shorten,
      '@limit syntax.relation marker="to" from=$directive to=$count',
      '@count syntax.nominal dependent="one" head="sentence"',
    ].join('\n'), 'extract_found'],
  ].entries()) {
    const { circuit, reply, meta } = await session.turn(text, { syntaxSopOverride });
    assert.equal(meta.status, status);
    assert.ok(reply.length < prevLength);
    prevLength = reply.length;
    const [artifact] = circuit.byType('session.artifact').filter(wire => attrFirst(wire, 'turn') === String(index + 1));
    assert.equal(attrFirst(artifact, 'text'), reply);
    assert.equal(attrFirst(artifact, 'required_count'), '2');
    const units = circuit.byType('session.required_unit').filter(wire => attrFirst(wire, 'artifact') === artifact.id);
    assert.equal(units.length, 2);
    for (const [role, predicate, argument, required, budget] of [
      ['communicative_intent', 'request', 'a map', request, 'sentence'],
      ['audience', 'address', 'Zoë', prefix, 'structural'],
    ]) {
      const unit = units.find(wire => attrFirst(wire, 'role') === role);
      assert.equal(attrFirst(unit, 'predicate'), predicate);
      assert.equal(attrFirst(unit, 'argument'), argument);
      assert.equal(attrFirst(unit, 'budget'), budget);
      assert.equal(attrFirst(unit, 'text'), required);
      assert.equal(reply.slice(Number(attrFirst(unit, 'start')), Number(attrFirst(unit, 'end'))), required);
      assert.equal(attrFirst(unit, 'origin_turn'), '1');
      const origin = attrFirst(unit, 'origin_id');
      if (index === 0) {
        origins.set(role, origin);
        const rendered = circuit.get(origin);
        assert.equal(rendered.type, 'tool.template_unit');
        assert.equal(attrFirst(rendered, 'result'), attrFirst(artifact, 'evidence_id'));
      }
      assert.equal(origin, origins.get(role));
    }
    if (index === 1) assert.equal(reply, prefix + request);
  }
  const reduced = await session.turn('Shorten it.', { syntaxSopOverride: shorten });
  assert.equal(reduced.meta.status, 'extract_not_shorter');
  assert.ok(reduced.circuit.byType('session.artifact').every(wire => attrFirst(wire, 'turn') === '2'));
});
