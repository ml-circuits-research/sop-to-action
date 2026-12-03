import assert from 'node:assert/strict';
import test from 'node:test';
import { preflightGraphRules } from '../src/core/graph-rule-preflight.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { parseGraphRules, replayGraphFirings, runGraphProgram } from '../src/core/graph-rules.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';

const group = '@group graph.rule when="req.root id=?req" collect="req.item owner=?req as=?members" emit="plan.set ref.owner=?req refs.input=?members"';
const wires = parseSop('@r req.root\n@s req.root\n@z req.item owner=$r\n@a req.item owner=$r');
test('aggregate matches are scoped, include empty groups and replay with complete evidence', () => {
  for (const source of [wires, [...wires].reverse()]) {
    const result = runGraphProgram(source, parseGraphRules(group));
    const sets = result.wires.filter(wire => wire.type === 'plan.set');
    for (const w of sets) assert.deepEqual(attrValues(w, 'input'), attrFirst(w, 'owner') === 'r' ? ['a','z'] : []);
    assert.equal(sets.length, 2);
    assert.deepEqual(result.firings.find(f => f.witnesses.includes('r')).witnesses, ['r','a','z']);
    assert.deepEqual(replayGraphFirings(source, result.firings), result.wires);
  }
});

test('aggregation uses a complete stratum snapshot and rejects unbound filters', () => {
  const generate = '@generate graph.rule when="req.root id=?r" emit="req.item ref.owner=?r"';
  const result = runGraphProgram(parseSop('@r req.root'), parseGraphRules(generate + '\n' + group.replace('graph.rule ', 'graph.rule stage=1 ')));
  assert.equal(attrValues(result.wires.find(w => w.type === 'plan.set'),'input').length, 1);
  assert.throws(() => runGraphProgram(wires, parseGraphRules(group.replace('owner=?req as=', 'owner=?missing as='))), /Unbound collection/);
});

const projected = group.replace('as=?members', 'project=item.ref as=?members');
const projectionData = parseSop(`
@r req.root
@s req.root
@a req.item owner=$r item.ref=$z item.ref=$p
@b req.item owner=$r item.ref=$z
@c req.item owner=$r
@p req.target
@z req.target
`);

test('collection projection deduplicates and sorts refs but attributes matches to source wires', () => {
  for (const data of [projectionData, [...projectionData].reverse()]) {
    const result = runGraphProgram(data, parseGraphRules(projected));
    const sets = result.wires.filter(({ type }) => type === 'plan.set');
    assert.equal(sets.length, 2);
    for (const set of sets) assert.deepEqual(attrValues(set, 'input'), attrFirst(set, 'owner') === 'r' ? ['p', 'z'] : []);
    assert.deepEqual(result.firings.find((firing) => firing.witnesses.includes('r')).witnesses, ['r', 'a', 'b', 'c']);
    assert.deepEqual(replayGraphFirings(data, result.firings), result.wires);
  }

  const replace = projected.replace(/emit=.*$/u, 'update="req.target at=$z"');
  assert.throws(() => runGraphProgram(projectionData, parseGraphRules(replace)), /can only replace matched facts/u);
  const badValue = parseSop('@r req.root\n@a req.item owner=$r item.ref=z');
  assert.throws(() => runGraphProgram(badValue, parseGraphRules(projected)), /requires reference values/u);
});

test('collection projection requires a static schema-declared ref field', () => {
  for (const spec of ['project=?field', 'project=$field', 'project=item.ref project=owner', 'matches.project=field']) {
    assert.throws(() => parseGraphRules(projected.replace('project=item.ref', spec)), /project must name/u);
  }
  const schemaValidator = new SchemaValidator();
  schemaValidator.loadSchemaText(`
@root core.type of=req.root closed=true
@row core.type of=req.item
@owner core.slot of=req.item key=owner kind=ref
@project core.slot of=req.item key=item.ref kind=ref many=true
@nonref core.slot of=req.item key=label kind=string
@mixed core.slot of=req.item key=mixed kind=ref kind=string
@set core.type of=plan.set
`);
  const stage = {
    name: 'collector', inputTypes: new Set(['req.root', 'req.item']), internalTypes: new Set(),
    outputTypes: new Set(['plan.set']),
  };
  assert.doesNotThrow(() => preflightGraphRules(parseGraphRules(projected), stage, { schemaValidator }));
  for (const field of ['label', 'unknown', 'mixed', 'id']) {
    const rules = parseGraphRules(projected.replace('project=item.ref', 'project=' + field));
    assert.throws(() => preflightGraphRules(rules, stage, { schemaValidator }), /must be a declared reference slot/u);
  }
});

test('collection cardinality gates count distinct projected refs and replay their evidence', () => {
  const bounded = projected.replace('as=?members', 'min_count=2 max_count=2 as=?members');
  const result = runGraphProgram(projectionData, parseGraphRules(bounded));
  const sets = result.wires.filter(wire => wire.type === 'plan.set');
  assert.equal(sets.length, 1);
  assert.equal(attrFirst(sets[0], 'owner'), 'r');
  assert.deepEqual(attrValues(sets[0], 'input'), ['p', 'z']);
  assert.deepEqual(replayGraphFirings(projectionData, result.firings), result.wires);
  for (const bounds of ['min_count=3', 'max_count=1', 'min_count=0 max_count=0']) {
    const rules = parseGraphRules(projected.replace('as=?members', bounds + ' as=?members'));
    const accepted = runGraphProgram(projectionData, rules).wires.filter(wire => wire.type === 'plan.set');
    assert.deepEqual(accepted.map(wire => attrFirst(wire, 'owner')), bounds.includes('max_count') ? ['s'] : []);
  }
  const unprojected = runGraphProgram(wires, parseGraphRules(group.replace('as=?members', 'min_count=1 as=?members')));
  assert.deepEqual(unprojected.wires.filter(wire => wire.type === 'plan.set').map(wire => attrFirst(wire, 'owner')), ['r']);
});

test('collection cardinality rejects invalid and contradictory bounds before execution', () => {
  for (const bounds of ['min_count=-1', 'min_count=1.5', 'min_count=?count', 'min_count=\\"1\\"',
    'max_count=9007199254740992', 'min_count=1 min_count=2', 'min_count=2 max_count=1']) {
    assert.throws(() => parseGraphRules(group.replace('as=?members', bounds + ' as=?members')), /collection/u);
  }
});
