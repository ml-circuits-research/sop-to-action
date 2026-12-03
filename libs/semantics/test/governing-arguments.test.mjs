import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues as values, readVal } from '../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../src/interpret-legacy-goals.mjs';
import { projectInterpretationOutcome } from '../src/interpretation-outcome.mjs';

const enrich = input => interpretLegacySemanticGoals(input, { strategy: 'governing-arguments' });
const fallback = input => interpretLegacySemanticGoals(input, { strategy: 'governing-fallback' });

function assertAcyclic(goal, root) {
  const open = new Set();
  const checked = new Set();
  function visit(id) {
    assert.equal(open.has(id), false, 'cyclic goal evidence at ' + id);
    if (checked.has(id)) return;
    open.add(id);
    for (const token of Object.values(goal.get(id).attrs).flat()) {
      const { kind, v } = readVal(token);
      if (kind === 'ref') visit(v);
    }
    open.delete(id);
    checked.add(id);
  }
  visit(root.id);
  assert.equal(checked.size, goal.wires.length);
}

function reader(t) {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => runtime.close());
  return (text, ...syntax) => runtime.createConversation(text).turn({ text, parse: { sop: syntax.join('\n') } }).semantics;
}

test('each dependent retains only its own overt grammatical arguments and original nominal spans', t => {
  const text = 'Ask whether the green gauge failed before opening a rear hatch.';
  const input = reader(t)(text,
    '@matrix syntax.clause form=imperative verb="Ask"',
    '@failure syntax.clause form=interrogative subject=$gauge verb="failed"',
    '@gauge syntax.nominal dependent="the" dependent="green" head="gauge"',
    '@matrix_edge syntax.relation from=$matrix to=$failure marker="whether"',
    '@open syntax.clause form=nonfinite verb="opening" complement=$hatch',
    '@hatch syntax.nominal dependent="a" dependent="rear" head="hatch"',
    '@dependent_edge syntax.relation from=$failure to=$open marker="before"');
  const original = structuredClone(input.wires);
  const baseline = fallback(input);
  const result = enrich(input);
  assert.deepEqual(input.wires, original);
  assert.deepEqual(result.circuit.wires.slice(0, original.length), original);
  assert.equal(result.status, 'goal_hypotheses');
  assert.deepEqual(result.roots, baseline.roots);
  assert.deepEqual(result.outcome, baseline.outcome);
  assert.equal(baseline.circuit.byType('sem.governing_argument').length, 0);

  const [goal] = result.goalCircuits;
  assertAcyclic(goal, result.roots[0]);
  const args = goal.byType('sem.governing_argument');
  assert.equal(args.length, 2);
  for (const [clause, role, nominal, modifiers] of [
    ['failure', 'subject', 'gauge', ['the', 'green']],
    ['open', 'complement', 'hatch', ['a', 'rear']],
  ]) {
    const arg = args.find(wire => field(wire, 'clause') === clause);
    const owner = goal.byType('sem.governing_dependent').find(wire => values(wire, 'argument').includes(arg.id));
    assert.equal(field(arg, 'turn'), 'turn.input');
    assert.equal(field(owner, 'clause'), clause);
    assert.equal(field(owner, 'turn'), field(arg, 'turn'));
    assert.equal(field(owner, 'role'), 'unclassified');
    assert.deepEqual(values(owner, 'argument'), [arg.id]);
    assert.equal(field(arg, 'role'), role);
    assert.equal(field(arg, 'nominal'), nominal);
    const head = goal.get(field(arg, 'head_span'));
    const spans = values(arg, 'modifier_span').map(id => goal.get(id));
    assert.equal(field(head, 'text'), nominal);
    assert.deepEqual(spans.map(span => field(span, 'text')), modifiers);
    for (const span of [head, ...spans]) {
      assert.equal(field(span, 'source'), nominal);
      assert.equal(field(span, 'turn'), 'turn.input');
      assert.equal(text.slice(Number(field(span, 'start')), Number(field(span, 'end'))), field(span, 'text'));
      assert.deepEqual(span, original.find(wire => wire.id === span.id));
    }
  }
  assert.deepEqual(enrich(result.circuit).circuit.wires, result.circuit.wires);
  assert.deepEqual(projectInterpretationOutcome(result.circuit).wires, result.circuit.wires);

  const changed = structuredClone(result.circuit.wires);
  const [first, second] = changed.filter(wire => wire.type === 'sem.governing_argument');
  first.attrs.modifier_span = [...second.attrs.modifier_span];
  assert.throws(() => projectInterpretationOutcome(changed), /original source and dependent evidence/u);
  assert.throws(() => enrich(changed), /conflicting governing goal projection/u);
});

test('a dependent can retain both overt grammatical ports, including a head without modifiers', t => {
  const input = reader(t)('Ask whether they read a book.',
    '@matrix syntax.clause form=imperative verb="Ask"',
    '@child syntax.clause form=declarative verb="read" subject=$they complement=$book',
    '@they syntax.nominal head="they"',
    '@book syntax.nominal dependent="a" head="book"',
    '@edge syntax.relation from=$matrix to=$child marker="whether"');
  const [goal] = enrich(input).goalCircuits;
  const [dependent] = goal.byType('sem.governing_dependent');
  const args = values(dependent, 'argument').map(id => goal.get(id));
  assert.deepEqual(args.map(arg => field(arg, 'role')).sort(), ['complement', 'subject']);
  const subject = args.find(arg => field(arg, 'role') === 'subject');
  assert.equal(field(goal.get(field(subject, 'head_span')), 'text'), 'they');
  assert.deepEqual(values(subject, 'modifier_span'), []);
});

test('shared and coordinated ports cannot borrow another owner’s evidence', t => {
  const read = reader(t);
  const shared = read('Watch the crew inspect a gauge.',
    '@matrix syntax.clause form=imperative verb="Watch" complement=$crew',
    '@crew syntax.nominal dependent="the" head="crew"',
    '@child syntax.clause form=declarative verb="inspect" subject=$crew complement=$gauge',
    '@gauge syntax.nominal dependent="a" head="gauge"',
    '@edge syntax.relation from=$matrix to=$child');
  const sharedResult = enrich(shared);
  assert.deepEqual(sharedResult.roots, fallback(shared).roots);
  assert.deepEqual(sharedResult.circuit.byType('sem.governing_argument').map(arg => [field(arg, 'role'), field(arg, 'nominal')]),
    [['complement', 'gauge']]);

  const coordinated = read('Prepare to inspect gauges and locks.',
    '@matrix syntax.clause form=imperative verb="Prepare"',
    '@child syntax.clause form=nonfinite verb="inspect" complement=$items',
    '@edge syntax.relation from=$matrix to=$child marker="to"',
    '@items syntax.coordination conjunction="and" conjunct=$gauges conjunct=$locks',
    '@gauges syntax.nominal head="gauges"',
    '@locks syntax.nominal head="locks"');
  assert.equal(fallback(coordinated).status, 'goal_hypotheses');
  assert.deepEqual(enrich(coordinated), fallback(coordinated));
});

test('missing original nominal proof and non-governing turns preserve fallback outcomes', t => {
  const read = reader(t);
  const source = read('Prepare to inspect gauges.',
    '@matrix syntax.clause form=imperative verb="Prepare"',
    '@child syntax.clause form=nonfinite verb="inspect" complement=$gauges',
    '@edge syntax.relation from=$matrix to=$child marker="to"',
    '@gauges syntax.nominal head="gauges"');
  const incomplete = source.wires.filter(wire => wire.type !== 'turn.lexical_span' || field(wire, 'source') !== 'gauges');
  assert.equal(fallback(incomplete).status, 'no_licensed_goal');
  assert.deepEqual(enrich(incomplete), fallback(incomplete));
  const elliptical = read('Prepare to inspect gauges and locks.',
    '@matrix syntax.clause form=imperative verb="Prepare"',
    '@child syntax.clause form=nonfinite verb="inspect" complement=$gauges',
    '@gauges syntax.nominal head="gauges"',
    '@fragment syntax.clause form=fragment ellipsis=$child complement=$locks',
    '@locks syntax.nominal head="locks"',
    '@pair syntax.coordination conjunction="and" conjunct=$child conjunct=$fragment',
    '@edge syntax.relation from=$matrix to=$child marker="to"');
  assert.equal(fallback(elliptical).status, 'no_licensed_goal');
  assert.deepEqual(enrich(elliptical), fallback(elliptical));

  const ordinary = read('Inspect gauges.', '@only syntax.clause form=imperative verb="Inspect" complement=$gauges',
    '@gauges syntax.nominal head="gauges"');
  assert.deepEqual(enrich(ordinary), fallback(ordinary));
});
