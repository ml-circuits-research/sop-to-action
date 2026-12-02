import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { parseSop } from '../../../src/core/sop.mjs';
import { inspect, requestChecks, validateParagraph } from './oracle.mjs';

test('complete lexical evidence belongs to the governing clause and cannot be spliced', () => {
  const raw = 'Describe fish in coral.';
  const row = { track: 'lookup', surface: 'fish in coral' };
  const seed = `
    @turn turn.input text="${raw}"
    @clause syntax.clause form=imperative verb="Describe" complement=$fish
    @fish syntax.nominal head="fish"
    @coral syntax.nominal head="coral"
    @in syntax.relation marker="in" from=$fish to=$coral
    @goal plan.goal source=$clause label="fish in coral" topic_phrase=$phrase
    @phrase sem.nominal_phrase turn=$turn root=$fish governor=$clause role=complement
      start=9 end=22 text="fish in coral" span=$fish_span span=$in_span span=$coral_span
  `;
  const span = (id, node, field, text) => {
    const start = raw.indexOf(text);
    return `@${id} turn.lexical_span turn=$turn source=$${node} field=${field} occurrence=1 start=${start} end=${start + text.length} text="${text}"`;
  };
  const proof = [span('verb_span', 'clause', 'verb', 'Describe'), span('fish_span', 'fish', 'head', 'fish'),
    span('in_span', 'in', 'marker', 'in'), span('coral_span', 'coral', 'head', 'coral')].join('\n');
  const check = text => {
    const circuit = new Circuit(parseSop(text + '\n' + proof));
    return requestChecks(circuit, raw, row, circuit.get('goal'));
  };
  assert.deepEqual(check(seed), { lexical: true, clauseScope: true });
  assert.equal(check(seed.replace('from=$fish to=$coral', 'from=$clause to=$coral')).lexical, false);
  assert.equal(check(seed.replace('span=$in_span', 'span=$verb_span')).lexical, false);
  assert.equal(check(seed.replace('governor=$clause', 'governor=$in')).lexical, false);
  assert.equal(check(seed + '\n@second syntax.clause verb="Ask" form=imperative').clauseScope, false);
});

test('paragraph oracle rejects truncation, splicing, shifted offsets and extra text', () => {
  const first = 'Ores contain minerals.';
  const second = 'Smelting separates materials.';
  const later = 'This separate paragraph comes later.';
  const source = first + ' ' + second + '\n\n' + later;
  const span = (id, text) => ({ id, start: source.indexOf(text), end: source.indexOf(text) + text.length, text });
  const a = span('a', first);
  const b = span('b', second);
  const c = span('c', later);
  assert.equal(validateParagraph(first + ' ' + second, source, [a, b]), true);
  assert.equal(validateParagraph(first, source, [a]), false);
  assert.equal(validateParagraph(first + ' ' + later, source, [a, c]), false);
  assert.equal(validateParagraph(first + ' ' + second, source, [a, { ...b, start: b.start - 1 }]), false);
  assert.equal(validateParagraph(first + ' ' + second, source, [a, c]), false);
  assert.equal(validateParagraph('Sure. ' + first + ' ' + second, source, [a, b]), false);
});

test('a correct reply cannot borrow receipts or same-label evidence from a different invocation', () => {
  const row = { id: 'fixture', label: 'quartz', relation: 'description', track: 'lookup',
    surface: 'quartz', fact: 'Quartz is a mineral.' };
  const seed = `
    @clause syntax.clause form=imperative verb="Describe"
    @goal plan.goal source=$clause label="quartz" relation=description
    @step plan.step goal=$goal operation=lookup label="quartz" relation=description
    @lookup tool.lookup input=$step
    @result tool.result step=$step status=found label="quartz" relation=description
      evidence=$fact.fixture value="Quartz is a mineral."
    @fact.fixture kb.record source=qualified-information-transfer source_id="fact.fixture"
      label="quartz" relation=description value="Quartz is a mineral."
    @decoy kb.record source=qualified-information-decoy source_id="decoy"
      label="quartz" relation=description value="Quartz is a mineral."
    @receipt.lookup exec.receipt activation=lookup operation=tool.lookup scope=tool_execution writes=result writes=fact.fixture
    @render cnl.render input=$result input=$template
    @reply chat.reply source=$result template=$template result=found text="Quartz is a mineral."
    @receipt.render exec.receipt activation=render operation=cnl.render scope=realization writes=reply
  `;
  const grade = text => inspect(row, 'Describe quartz', {
    circuit: new Circuit(parseSop(text)), meta: { status: 'found', nluStatus: 'ok' }, reply: row.fact,
  }).delivery;
  assert.equal(grade(seed), true);
  assert.equal(grade(seed.replace('evidence=$fact.fixture', 'evidence=$decoy').replace('writes=fact.fixture', 'writes=decoy')), false);
  assert.equal(grade(seed.replace('input=$result input=$template', 'input=$decoy input=$template')), false);
  assert.equal(grade(seed.replace('writes=result writes=fact.fixture', 'writes=result')), false);
});
