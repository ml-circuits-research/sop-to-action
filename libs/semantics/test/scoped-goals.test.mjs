import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, writeVal } from '../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { interpretScopedSemanticGoals } from '../src/index.mjs';

function read(t) {
  const dialogue = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => dialogue.close());
  const text = 'Inspect the gauge near a bench.\nWho called?';
  const sop = [
    '@cmd syntax.clause form=imperative verb="Inspect" complement=$gauge',
    '@gauge syntax.nominal dependent="the" head="gauge"',
    '@edge syntax.relation from=$gauge to=$bench marker="near"',
    '@bench syntax.nominal dependent="a" head="bench"',
    '@ask syntax.clause form=interrogative subject=$who verb="called"',
    '@who syntax.nominal head="Who"',
  ].join('\n');
  return dialogue.createConversation(t.name).turn({ text, parse: { status: 'parsed', candidateCount: 1, sop } }).semantics;
}

test('scoped goals retain the original speaker and syntax evidence in each root closure', t => {
  const input = read(t);
  const original = structuredClone(input.wires);
  const result = interpretScopedSemanticGoals(input);
  assert.equal(result.status, 'complete');
  assert.deepEqual(result.circuit.wires.slice(0, original.length), original);
  assert.deepEqual(input.wires, original);
  const [command, question] = result.goalCircuits;
  assert.equal(command.byType('turn.input').length, 1);
  assert.deepEqual(command.get('turn.input'), question.get('turn.input'));
  assert.deepEqual(command.get('dialogue.current'), question.get('dialogue.current'));
  assert.ok(command.get('edge'));
  assert.ok(command.get('bench'));
  assert.equal(question.get('edge'), null);
  const scopes = result.scopes.map(scope => [attrFirst(scope, 'text'), attrFirst(scope, 'start'), attrFirst(scope, 'end')]);
  assert.deepEqual(scopes, [['Inspect the gauge near a bench.', '0', '31'], ['Who called?', '32', '43']]);
  assert.ok(attrValues(result.scopes[0], 'syntax').includes('edge'));
  assert.deepEqual(result.roots.map(root => attrFirst(root, 'scope')), result.scopes.map(scope => scope.id));
});

test('an altered archived occurrence cannot authorize either request', t => {
  const input = read(t);
  const verb = input.wires.find(wire => wire.type === 'turn.lexical_span' && attrFirst(wire, 'source') === 'ask');
  for (const change of [
    { start: [writeVal(0)] },
    { last_start: [writeVal(0)] },
    { turn: [writeVal(attrFirst(verb, 'turn'), 'string')] },
    { text: [writeVal(attrFirst(verb, 'text'), 'atom')] },
    { text: [...verb.attrs.text, ...verb.attrs.text] },
  ]) {
    const wires = input.wires.map(wire => wire === verb ? { ...wire, attrs: { ...wire.attrs, ...change } } : wire);
    const result = interpretScopedSemanticGoals(wires);
    assert.equal(result.status, 'unsupported');
    assert.deepEqual(result.circuit.wires, wires);
    assert.deepEqual(result.scopes, []);
    assert.deepEqual(result.roots, []);
  }
});
