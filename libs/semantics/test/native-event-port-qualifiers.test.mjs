import assert from 'node:assert/strict';
import test from 'node:test';
import { attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../planning/src/index.mjs';
import { interpretSemanticGoals, projectNativeEventFrames } from '../src/index.mjs';

const syntax = `
@request syntax.clause form=imperative verb="Illustrate" complement=$artifact
@artifact syntax.nominal head="monograph"
@first syntax.relation from=$artifact to=$concept marker="concerning"
@concept syntax.nominal head="isostasy"
@second syntax.relation from=$artifact to=$audience marker="concerning"
@audience syntax.nominal head="geodesists"
`;
const catalog = parseSop(`
@fixture.frame sem.command_frame verb="illustrate"
@fixture.theme sem.command_role_requirement frame=$fixture.frame role=theme port_kind=direct_complement
`);

function project(extra = '', source = syntax) {
  const a2 = interpretSemanticGoals(parseSop(source + extra));
  return projectNativeEventFrames(a2.circuit, { catalog });
}

function qualifiers(projected) {
  return projected.eventPorts.flatMap(port => attrValues(port, 'qualifier')).sort();
}

test('port-local qualifiers transfer across unseen catalog, nominal, and marker values', () => {
  const projected = project();
  assert.deepEqual(qualifiers(projected), ['first', 'second']);
  assert.deepEqual(qualifiers(project('', syntax.replace(/concerning/gu, 'regarding'))), ['first', 'second']);
  assert.deepEqual(qualifiers(project('', syntax.replace(/^@first .*\n/mu, ''))), ['second']);

  const a3 = preserveSemanticGoals(projected.circuit);
  const ablated = projected.circuit.wires.map(wire => {
    if (wire.type !== 'sem.native_event_port') return wire;
    const { qualifier, ...attrs } = wire.attrs;
    return { ...wire, attrs };
  });
  const baseline = preserveSemanticGoals(ablated);
  assert.deepEqual(a3.obligations, baseline.obligations);
  assert.deepEqual(a3.circuit.get(projected.eventPorts[0].id), projected.eventPorts[0]);
  assert.deepEqual(refinePlanningGoals(a3.circuit).refinements, refinePlanningGoals(baseline.circuit).refinements);
});

test('ambiguous, repeated, shared, negated, nonlocal, and coordinated attachments are withheld', () => {
  for (const [reason, source, extra] of [
    ['ambiguous', syntax.replace('to=$concept marker=', 'to=$concept attachment=ambiguous marker='), ''],
    ['negated edge', syntax.replace('to=$concept marker=', 'to=$concept negation="not" marker='), ''],
    ['clause-owned', syntax.replace('from=$artifact to=$concept', 'from=$request to=$concept'), ''],
    ['repeated target', syntax, '@duplicate syntax.relation from=$artifact to=$concept marker="concerning"\n'],
    ['target reused by clause', syntax, '@elsewhere syntax.clause form=declarative verb="concerns" complement=$concept\n'],
    ['coordinated target', syntax, '@extra syntax.nominal head="topography"\n@pair syntax.coordination conjunct=$concept conjunct=$extra conjunction="and"\n'],
    ['coordinated relation', syntax, '@extra syntax.relation from=$artifact to=$audience marker="about"\n@pair syntax.coordination conjunct=$first conjunct=$extra conjunction="and"\n'],
  ]) {
    const projected = project(extra, source);
    assert.ok(projected.circuit.get('first'), reason);
    assert.ok(!qualifiers(projected).includes('first'), reason);
    const forged = projected.circuit.wires.map(wire => wire.id === projected.eventPorts[0].id
      ? { ...wire, attrs: { ...wire.attrs, qualifier: ['$first'] } }
      : wire);
    assert.throws(() => preserveSemanticGoals(forged), /unlicensed or duplicate local qualifier/u, reason);
  }
});

test('tentative, negative, and duplicate port evidence cannot carry local qualifier citations', () => {
  for (const [source, extra] of [
    [syntax, '@second_object syntax.nominal head="outline"\n'],
    [syntax.replace('complement=$artifact', 'negation="not" complement=$artifact'), ''],
  ]) {
    const input = extra ? source.replace('complement=$artifact', 'complement=$artifact complement=$second_object') : source;
    const projected = project(extra, input);
    assert.deepEqual(qualifiers(projected), []);
    const forged = projected.circuit.wires.map(wire => wire.id === projected.eventPorts[0].id
      ? { ...wire, attrs: { ...wire.attrs, qualifier: ['$first'] } }
      : wire);
    assert.throws(() => preserveSemanticGoals(forged), /unlicensed or duplicate local qualifier/u);
  }
  const projected = project();
  const forged = projected.circuit.wires.map(wire => wire.id === projected.eventPorts[0].id
    ? { ...wire, attrs: { ...wire.attrs, qualifier: ['$first', '$first'] } }
    : wire);
  assert.throws(() => preserveSemanticGoals(forged), /unlicensed or duplicate local qualifier/u);
});
