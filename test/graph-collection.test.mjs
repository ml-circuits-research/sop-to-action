import assert from 'node:assert/strict';
import test from 'node:test';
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
