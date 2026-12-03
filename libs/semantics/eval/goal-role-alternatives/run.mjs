import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../src/interpret-goals.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { readFixture } from '../official-benchmarks/fixtures.mjs';

const root = new URL('../official-benchmarks/', import.meta.url);
const pools = ['mtbench', 'ifeval', 'arc'];
const counters = () => ({ turns: 0, turnsWithAlternatives: 0, roots: 0, rootsWithAlternatives: 0,
  labelledCoordination: 0, parallelSequences: 0, selectionDemands: 0, fragmentSelectors: 0 });
const all = { official: counters(), frozen: counters() };
const byPool = {};

function verify({ circuit, roots, goalCircuits, informationDemands }, wire) {
  const goal = roots.find(root => root.id === field(wire, 'goal'));
  assert.ok(goal, 'Alternative must cite a retained current goal');
  assert.ok(goalCircuits.every(slice => !slice.get(wire.id)), 'Turn-level evidence must not alter isolated slices');
  assert.equal(field(wire, 'role'), 'answer_option_material');
  assert.equal(field(wire, 'activation'), 'unresolved');
  const selector = circuit.get(field(wire, 'selector'));
  assert.equal(selector?.type, 'syntax.nominal');
  const selection = circuit.get(field(wire, 'selection'));
  if (selection) {
    assert.ok(informationDemands.some(demand => demand.id === selection.id));
    assert.equal(field(selection, 'kind'), 'selection');
    assert.equal(field(selection, 'scope'), 'matrix');
    assert.equal(field(selection, 'owner'), selector.id);
    assert.notEqual(field(selection, 'goal'), goal.id);
  } else {
    const fragment = circuit.get(field(wire, 'fragment'));
    assert.equal(field(fragment, 'form'), 'fragment');
    const edge = circuit.get(field(wire, 'selector_relation'));
    if (edge) assert.equal(field(edge, 'to'), selector.id);
    else assert.ok(attrValues(fragment, 'complement').includes(selector.id));
  }
  const focus = attrValues(wire, 'focus').map(id => circuit.get(id));
  const peers = attrValues(wire, 'peer').map(id => circuit.get(id));
  assert.ok(peers.length > 0 && peers.every(peer => focus.every(item => peer.id !== item.id)));
  if (field(wire, 'shape') === 'parallel_labelled_coordination') {
    assert.equal(focus.length, 1);
    assert.equal(focus[0].id, field(goal, 'coordination'));
    const marker = attrValues(focus[0], 'conjunction').map(word => word.toLowerCase());
    const members = attrValues(focus[0], 'conjunct');
    for (const peer of peers) {
      assert.equal(peer.type, 'syntax.coordination');
      assert.deepEqual(attrValues(peer, 'conjunction').map(word => word.toLowerCase()), marker);
      assert.equal(attrValues(peer, 'conjunct').length, members.length);
      assert.ok(attrValues(peer, 'conjunct').every(id => !members.includes(id)));
    }
    assert.equal(circuit.get(field(wire, 'focus_label')).type, 'syntax.nominal');
    assert.ok(attrValues(wire, 'peer_label').every(id => circuit.get(id).type === 'syntax.nominal'));
  } else {
    assert.equal(field(wire, 'shape'), 'parallel_sequences');
    assert.ok(selection);
    assert.equal(focus.length, 2);
    const clause = circuit.get(field(goal, 'clause'));
    assert.notEqual(field(focus[0], 'from'), field(focus[1], 'from'));
    assert.ok(focus.every(edge => attrValues(clause, 'complement').includes(field(edge, 'from'))));
    assert.ok(peers.every(edge => !attrValues(clause, 'complement').includes(field(edge, 'from'))));
    for (const edge of [...focus, ...peers]) {
      assert.equal(edge.type, 'syntax.relation');
      assert.equal(field(edge, 'marker'), field(focus[0], 'marker'));
      assert.equal(field(edge, 'attachment'), undefined);
    }
  }
}

function inspect(source, pool, syntax) {
  const result = interpretSemanticGoals(syntax);
  const wires = result.goalRoleAlternatives;
  for (const wire of wires) verify(result, wire);
  byPool[pool] ??= counters();
  for (const bucket of [all[source], byPool[pool]]) {
    bucket.turns++;
    bucket.turnsWithAlternatives += Number(wires.length > 0);
    bucket.roots += result.roots.length;
    bucket.rootsWithAlternatives += new Set(wires.map(wire => field(wire, 'goal'))).size;
    bucket.labelledCoordination += wires.filter(wire => field(wire, 'shape') === 'parallel_labelled_coordination').length;
    bucket.parallelSequences += wires.filter(wire => field(wire, 'shape') === 'parallel_sequences').length;
    bucket.selectionDemands += wires.filter(wire => field(wire, 'selection')).length;
    bucket.fragmentSelectors += wires.filter(wire => field(wire, 'fragment')).length;
  }
}

for (const pool of pools) {
  const directory = new URL(pool + '/cases/', root);
  for (const file of readdirSync(directory).sort()) {
    const { item } = readFixture(pool, file, readFileSync(new URL(file, directory), 'utf8'));
    inspect('official', pool, item.current.syntax);
  }
}
const { conversations } = loadNativeDialogues();
for (const { pool, rows } of conversations) for (const { parse } of rows) {
  inspect('frozen', pool, parseSop(parse.sop ?? ''));
}
assert.equal(all.official.turns, 480);
assert.equal(all.frozen.turns, 1358);
assert.equal(conversations.length, 631);
console.log(JSON.stringify({ frozenConversations: conversations.length, ...all, byPool }, null, 2));
