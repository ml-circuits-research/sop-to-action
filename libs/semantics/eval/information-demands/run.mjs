import assert from 'node:assert/strict';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../src/interpret-goals.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';

// Review labels refer to the frozen syntax pack's order and each case's
// grammatical evidence. The interpretation itself receives only the wires.
const reviewed = new Map([
  [4, ['quantity:complement:dependent']],
  [5, ['person:complement:head']],
  [18, ['quantity:modifier:modifier']],
  [32, ['reason:modifier:modifier']],
  [35, ['selection:subject:head']],
  [54, ['place:modifier:modifier']],
  [61, ['manner:modifier:modifier']],
  [80, ['manner:modifier:modifier']],
  [96, ['value:complement:head']],
  [100, ['value:subject:dependent']],
  [193, ['degree:modifier:modifier']],
  [196, ['value:oblique:head']],
  [214, ['quantity:oblique:dependent']],
  [300, ['selection:complement:dependent']],
  [477, ['value:oblique:dependent']],
  [686, Array(3).fill('manner:modifier:modifier')],
  [943, ['time:modifier:modifier']],
  [1351, ['value:complement:dependent']],
]);
const distractors = new Set([8, 13, 15, 19, 30, 51, 56, 67, 95, 103, 224, 249]);
const { conversations, provenance } = loadNativeDialogues();
const totals = {
  turns: 0, interrogativeRoots: 0, rootsWithDemands: 0, turnsWithDemands: 0,
  demands: 0, reviewedPositives: 0, reviewedDistractors: 0, kind: {}, port: {}, site: {}, scope: {},
};
for (const { rows } of conversations) for (const { parse } of rows) {
  const ordinal = ++totals.turns;
  const { circuit, roots, goalCircuits, informationDemands } = interpretSemanticGoals(parseSop(parse.sop ?? ''));
  const interrogative = roots.filter(root => field(circuit.get(field(root, 'clause')), 'form') === 'interrogative');
  totals.interrogativeRoots += interrogative.length;
  totals.rootsWithDemands += new Set(informationDemands.map(demand => field(demand, 'goal'))).size;
  totals.turnsWithDemands += Number(informationDemands.length > 0);
  totals.demands += informationDemands.length;
  if (reviewed.has(ordinal)) {
    const actual = informationDemands.map(demand => ['kind', 'port', 'site'].map(key => field(demand, key)).join(':'));
    assert.deepEqual(actual.sort(), reviewed.get(ordinal).slice().sort(), 'positive ordinal ' + ordinal);
    totals.reviewedPositives++;
  }
  if (distractors.has(ordinal)) {
    assert.equal(informationDemands.length, 0, 'distractor ordinal ' + ordinal);
    totals.reviewedDistractors++;
  }
  for (const demand of informationDemands) {
    for (const fieldName of ['kind', 'port', 'site', 'scope']) {
      const value = field(demand, fieldName);
      totals[fieldName][value] = (totals[fieldName][value] ?? 0) + 1;
    }
    assert.equal(field(demand, 'status'), 'candidate');
    const ownerIndex = roots.findIndex(root => root.id === field(demand, 'goal'));
    assert.ok(ownerIndex >= 0);
    const slice = goalCircuits[ownerIndex];
    assert.ok(slice.get(demand.id));
    assert.ok(goalCircuits.every((other, index) => ownerIndex === index || !other.get(demand.id)));
    const owner = slice.get(field(demand, 'owner'));
    const clause = slice.get(field(demand, 'clause'));
    const lexeme = slice.get(field(demand, 'lexeme'));
    const site = field(demand, 'site');
    const port = field(demand, 'port');
    assert.equal(field(clause, 'form'), 'interrogative');
    assert.equal(field(lexeme, 'kind'), field(demand, 'kind'));
    assert.ok(attrValues(lexeme, 'site').includes(site));
    const tokens = attrValues(owner, site).map(value => value.toLowerCase());
    const lead = field(lexeme, 'lead');
    const tail = field(lexeme, 'tail');
    assert.ok(tokens.some((token, index) => token === lead && (!tail || tokens[index + 1] === tail)));
    const restrictors = attrValues(lexeme, 'nominal_head');
    if (restrictors.length) assert.ok(restrictors.includes(field(owner, 'head').toLowerCase()));
    if (port === 'modifier') assert.equal(owner.id, clause.id);
    else if (port === 'oblique') {
      const edge = slice.get(field(demand, 'relation'));
      assert.equal(field(edge, 'from'), clause.id);
      assert.equal(field(edge, 'to'), owner.id);
      assert.equal(field(edge, 'attachment'), undefined);
    } else assert.ok(attrValues(clause, port).includes(owner.id));
    if (field(demand, 'scope') === 'matrix') assert.equal(field(roots[ownerIndex], 'clause'), clause.id);
    else {
      const candidate = slice.get(field(roots[ownerIndex], 'candidate'));
      const edge = slice.get(field(demand, 'scope_relation'));
      assert.ok(attrValues(candidate, 'dependent_relation').includes(edge.id));
      assert.equal(field(edge, 'to'), clause.id);
    }
  }
}
assert.equal(totals.reviewedPositives, reviewed.size);
assert.equal(totals.reviewedDistractors, distractors.size);
console.log(JSON.stringify({ corpus: 'frozen native dialogue replay', digest: provenance.sha256, ...totals }, null, 2));
