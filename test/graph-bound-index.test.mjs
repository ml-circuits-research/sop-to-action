import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGraphRules, replayGraphFirings, runGraphProgram } from '../src/core/graph-rules.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';

function run(input, rules) {
  const wires = parseSop(input);
  const result = runGraphProgram(wires, parseGraphRules(rules));
  assert.deepEqual(replayGraphFirings(wires, result.firings), result.wires);
  return result.wires;
}

test('bound identities and values stay exact while literal selectors stay case insensitive', () => {
  const wires = run(`
@query query target=$RowID label="A"
@RowID record label="A"
@rowid record label="a"
@other other label="A"
`, `
@identity graph.rule when="query target=?target" when="record id=?target" emit="selected.id ref.source=?target"
@value graph.rule when="query label=?label" when="record id=?source label=?label" emit="selected.value ref.source=?source"
@literal graph.rule when="record id=?source id=rowid" emit="selected.literal ref.source=?source"
@literal_value graph.rule when="record id=?source label=A" emit="selected.literal_value ref.source=?source"
`);
  assert.deepEqual(wires.filter(wire => wire.type === 'selected.id').map(wire => attrFirst(wire, 'source')), ['RowID']);
  assert.deepEqual(wires.filter(wire => wire.type === 'selected.value').map(wire => attrFirst(wire, 'source')), ['RowID']);
  assert.deepEqual(wires.filter(wire => wire.type === 'selected.literal_value').map(wire => attrFirst(wire, 'source')), ['RowID', 'rowid']);
  assert.deepEqual(wires.filter(wire => wire.type === 'selected.literal').map(wire => attrFirst(wire, 'source')), ['RowID', 'rowid']);
});

test('repeated values and virtual or dynamic projections retain their original matching', () => {
  const wires = run(`
@q query label="A" wanted_count=2 first=$x slot=label
@r record label="A" label="A" member=$x member=$y
@x item
@y item
`, `
@select graph.rule
 when="query label=?label wanted_count=?count first=?first slot=?slot"
 when="record id=?source label=?label count.label=?count first.member=?first field.var.slot=?label all.member=?members"
 emit="selected ref.source=?source refs.member=?members"
`);
  const selected = wires.filter(wire => wire.type === 'selected');
  assert.equal(selected.length, 1);
  assert.deepEqual(attrValues(selected[0], 'member'), ['x', 'y']);
});

test('indexed guards and collections read the earlier stratum rather than live additions', () => {
  const wires = run('@q query', `
@create graph.rule when="query id=?owner" emit="record ref.owner=?owner"
@same_stratum graph.rule
 when="query id=?owner" when="record id=?record owner=?owner"
 collect="record owner=?owner as=?earlier"
 unless="record id=?record"
 emit="observed.same ref.record=?record refs.earlier=?earlier"
@next_stratum graph.rule stage=1
 when="query id=?owner" collect="record owner=?owner as=?earlier"
 emit="observed.next refs.earlier=?earlier"
`);
  const same = wires.find(wire => wire.type === 'observed.same');
  const next = wires.find(wire => wire.type === 'observed.next');
  assert.ok(same);
  assert.deepEqual(attrValues(same, 'earlier'), []);
  assert.deepEqual(attrValues(next, 'earlier'), [attrFirst(same, 'record')]);
});

test('replacement rebuilds the index and a missing or wrong-type ID never matches', () => {
  const wires = run(`
@q query target=$row label="new"
@missing query target=$absent label="new"
@wrong query target=$q label="new"
@row record label="old"
`, `
@replace graph.rule when="record id=?record label=old" update="record at=?record string.label=new"
@lookup graph.rule when="query id=?query target=?target label=?label" when="record id=?target label=?label"
 emit="selected ref.query=?query ref.source=?target"
`);
  const selected = wires.filter(wire => wire.type === 'selected');
  assert.equal(selected.length, 1);
  assert.equal(attrFirst(selected[0], 'query'), 'q');
});

test('decoded values and fact keys are not retained across separate interpreter calls', () => {
  const input = parseSop('@q query label="A"\n@r record label="A"');
  const rules = parseGraphRules('@join graph.rule when="query label=?label" when="record label=?label" emit="selected string.label=?label"');
  assert.equal(runGraphProgram(input, rules).wires.filter(wire => wire.type === 'selected').length, 1);
  input[1].attrs.label[0] = '"different"';
  assert.equal(runGraphProgram(input, rules).wires.filter(wire => wire.type === 'selected').length, 0);
});

test('resumed joins revisit newly enabled earlier matches in round order', () => {
  const input = parseSop(`
@first query
@second query
@third query
@m2 record owner=$second
@m2_duplicate record owner=$second
@m3 record owner=$third
`);
  const rules = parseGraphRules(`
@select graph.rule when="query id=?owner" when="record owner=?owner" emit="selected ref.owner=?owner"
@add graph.rule when="query id=first id=?owner" emit="record ref.owner=?owner"
`);
  const { wires, firings } = runGraphProgram(input, rules);
  assert.deepEqual(firings.map(firing => [firing.rule, firing.witnesses[0]]), [
    ['select', 'second'], ['add', 'first'], ['select', 'first'], ['select', 'third'],
  ]);
  assert.deepEqual(firings[0].witnesses, ['second', 'm2']);
  assert.deepEqual(replayGraphFirings(input, firings), wires);
});

test('resumed collections and guards retain snapshot identities after a live replacement', () => {
  const input = parseSop(`
@q1 query record=$r1
@q2 query record=$r2
@r1 record locked=false
@r2 record locked=true
`);
  const rules = parseGraphRules(`
@group graph.rule when="query record=?record"
 collect="record id=?record as=?members" emit="selected.group ref.record=?record refs.member=?members"
@guard graph.rule when="query record=?record"
 unless="record id=?record locked=true" emit="selected.guard ref.record=?record"
@replace graph.rule when="record id=?record locked=true" update="record at=?record locked=false"
@later graph.rule stage=1 when="query record=?record"
 collect="record id=?record as=?members" emit="selected.later ref.record=?record refs.member=?members"
`);
  const { wires, firings } = runGraphProgram(input, rules);
  assert.deepEqual(firings.map(firing => firing.rule), ['group', 'guard', 'replace', 'later', 'later']);
  assert.deepEqual(wires.filter(wire => wire.type === 'selected.later').map(wire => attrFirst(wire, 'member')),
    ['r1', 'r2']);
  assert.deepEqual(replayGraphFirings(input, firings), wires);
});
