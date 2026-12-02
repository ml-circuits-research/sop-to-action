import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { analyze, run } from './run.mjs';

const body = [
  '@material syntax.clause form=declarative verb="is" subject=$memo modifier="short"',
  '@memo syntax.nominal dependent="The" head="memo"',
].join('\n');

function top(text, syntax, evidence = '') {
  const graph = new Circuit();
  const turn = graph.makeWire('turn', 'turn.input', { text }, { text: 'string' });
  return new Circuit([turn, ...parseSop(syntax + '\n' + evidence), ...lexicalSpans('turn', text, syntax)]);
}

test('a colon proposal witnesses the exact source but cannot authorize execution', () => {
  const text = 'Rewrite: The memo is short.';
  const c = analyze(top(text, '@directive syntax.clause form=imperative verb="Rewrite"\n' + body));
  const [role] = c.byType('editorial.roles');
  assert.equal(attrFirst(role, 'operation'), 'rewrite');
  const window = c.get(attrFirst(role, 'window'));
  assert.equal(text.slice(Number(attrFirst(window, 'source_start')), Number(attrFirst(window, 'source_end'))), 'The memo is short.');
  assert.equal(c.byType('editorial.executable').length, 0);
});

test('unbound sibling instructions and competing source spans keep the request open', () => {
  const header = '@directive syntax.clause form=imperative verb="Rewrite"';
  const text = 'Rewrite for children: The memo is short.';
  const extra = [
    '@for syntax.relation marker="for" from=$directive to=$children',
    '@children syntax.nominal head="children"',
  ].join('\n');
  const unresolved = analyze(top(text, [header, extra, body].join('\n')));
  assert.equal(unresolved.byType('editorial.nomination').length, 1);
  assert.deepEqual(unresolved.byType('editorial.roles'), []);

  const competing = analyze(top('Rewrite: The memo is short.', header + '\n' + body, [
    '@passage.one turn.passage turn=$turn boundary="fixture" directive_end=7 start=9 end=27 text="The memo is short."',
    '@passage.two turn.passage turn=$turn boundary="fixture" directive_end=7 start=13 end=27 text="memo is short."',
  ].join('\n')));
  assert.deepEqual(competing.byType('editorial.window'), []);
  assert.deepEqual(competing.byType('editorial.roles'), []);
});

test('the frozen blinded panel shows diagnostic coverage and zero executable gains', async () => {
  const observed = await run();
  assert.equal(observed.rows.length, 24);
  assert.equal(observed.planner.goals, 0);
  assert.equal(observed.planner.steps, 0);
  assert.deepEqual(observed.nomination, { proposed: 11, falseAccepted: 2 });
  assert.equal(observed.roles.exactSourceAndOperation, 4);
  assert.equal(observed.roles.exactRolePairs, 1);
  assert.equal(observed.roles.falseAccepted, 3);
  assert.equal(observed.roles.executable, 0);
});
