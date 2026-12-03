import assert from 'node:assert/strict';
import { attrFirst as field, attrValues } from '../../../../../kernel/src/sop.mjs';

function feature(wire, encoding) {
  return { dimension: field(wire, 'dimension'), value: field(wire, 'value'), amount: field(wire, 'amount'), encoding };
}

/** Validate structural ownership independently before reading feature labels. */
export function scopedCandidates({ circuit, roots, outcome, goalCircuits }) {
  const turn = field(outcome, 'turn');
  const goals = new Map(roots.map((root, index) => [root.id, { root, slice: goalCircuits[index] }]));
  const sibling = circuit.byType('sem.response_constraint_candidate').map(wire => {
    const group = circuit.get(field(wire, 'group'));
    const source = field(wire, 'source');
    const targets = attrValues(wire, 'target');
    const members = attrValues(group, 'goal');
    assert.equal(group?.id, field(outcome, 'goal_group'), 'Candidate group must belong to the current outcome');
    assert.equal(group?.type, 'sem.syntax_goal_group');
    assert.equal(field(group, 'status'), 'relationship_unresolved');
    assert.equal(field(group, 'turn'), turn);
    assert.ok(goals.has(source) && members.includes(source) && targets.length > 0);
    assert.equal(new Set(targets).size, targets.length);
    assert.ok(targets.every(id => id !== source && goals.has(id) && members.includes(id)));
    assert.ok([source, ...targets].every(id => field(goals.get(id).root, 'turn') === turn));
    assert.equal(field(goals.get(source).root, 'clause'), field(wire, 'clause'));
    assert.equal(field(wire, 'scope'), targets.length === 1 ? 'single_possible_target' : 'multiple_possible_targets');
    return feature(wire, 'sibling');
  });
  const owned = circuit.byType('sem.owned_response_constraint_candidate').map(wire => {
    const { root, slice } = goals.get(field(wire, 'goal')) ?? {};
    assert.equal(field(root, 'turn'), turn, 'Owned candidate must belong to one current root');
    assert.deepEqual(slice.get(wire.id), wire, 'Owned candidate must be in the owning goal circuit');
    const clause = slice.get(field(wire, 'clause'));
    const owner = slice.get(field(wire, 'owner'));
    const operand = slice.get(field(wire, 'operand'));
    const relation = slice.get(field(wire, 'relation'));
    assert.equal(clause?.type, 'syntax.clause');
    assert.equal(operand?.type, 'syntax.nominal');
    assert.equal(owner?.type, 'syntax.nominal');
    if (field(wire, 'scope') === 'inline') {
      assert.equal(clause.id, field(root, 'clause'));
      assert.ok(attrValues(clause, 'complement').includes(owner.id), 'Inline output must be a direct grammatical object');
      assert.equal(relation?.type, 'syntax.relation');
      assert.ok([clause.id, owner.id].includes(field(relation, 'from')), 'Inline evidence must attach to the matrix or its object');
      assert.equal(field(relation, 'to'), operand.id);
    } else {
      assert.equal(field(wire, 'scope'), 'response_property');
      assert.equal(field(clause, 'form'), 'declarative');
      assert.equal(field(clause, 'subject'), owner.id);
      assert.ok(attrValues(clause, 'complement').includes(operand.id), 'Property clause must own the native constraint operand');
    }
    return feature(wire, 'owned');
  });
  return [...sibling, ...owned];
}
