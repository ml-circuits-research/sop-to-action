import assert from 'node:assert/strict';
import test from 'node:test';
import { runStageCase } from '../../../eval/stages/run.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';
import { suppliedPlanningEvidence } from '../../../eval/stages/supplied-directive-cases.mjs';

const directive = 'Give me a bullet list of the note in exactly two points';
const body = 'Two points were recorded. The lake froze.';
const syntax = [
  '@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact',
  '@recipient syntax.nominal head="me"',
  '@artifact syntax.nominal dependent="a" dependent="bullet" head="list"',
  '@source_edge syntax.relation from=$artifact to=$source marker="of"',
  '@source syntax.nominal dependent="the" head="note"',
  '@count_edge syntax.relation from=$clause to=$quantity marker="in"',
  '@quantity syntax.nominal dependent="exactly" dependent="two" head="points"',
];
const goal = '@goal plan.reshape_goal source=$passage clause=$clause input_unit=sentence output_layout=bullet_lines count=2';

function inputFor(header, grammar) {
  const text = header + ': ' + body;
  return [
    '@turn turn.input text=' + JSON.stringify(text),
    '@passage turn.passage turn=$turn boundary="nlu.envelope.nominal_operation" directive_end=' + header.length
      + ' start=' + (header.length + 2) + ' end=' + text.length + ' text=' + JSON.stringify(body),
    ...grammar, ...suppliedPlanningEvidence(header, grammar, 'clause', 'nominal_operation'),
  ].join('\n');
}

function verify(id, input, expected = '') {
  const result = runStageCase({ id, stage: 'syntax_to_plan', input, expected }, { captureExecution: true });
  assert.equal(result.passed, true, result.error);
  return result.execution;
}

test('post-source quantities require exact count and source witnesses', () => {
  const input = inputFor(directive, syntax);
  verify('owned quantity control', input, goal);
  const count = input.split('\n').find(line => line.includes('source=$quantity field=dependent occurrence=2 '));
  const source = input.split('\n').find(line => line.includes('source=$source field=head occurrence=1 '));
  assert.ok(count);
  assert.ok(source);
  verify('missing count witness', input.replace(count + '\n', ''));
  verify('duplicate count witness', input + '\n' + count.replace(/^@[^ ]+/u, '@duplicate'));
  verify('wrong count surface', input.replace(count, count.replace('text="two"', 'text="one"')));
  verify('missing source witness', input.replace(source + '\n', ''));
  verify('duplicate source witness', input + '\n' + source.replace(/^@[^ ]+/u, '@duplicate'));
});

test('an internal-looking coverage proof in the stage input cannot discharge an audience', () => {
  const grammar = [...syntax,
    '@extra syntax.relation from=$clause to=$audience marker="for"',
    '@audience syntax.nominal head="interns"',
  ];
  const input = inputFor(directive + ' for interns', grammar);
  const execution = verify('unowned audience', input);
  assert.ok(execution.wires.some(wire => wire.type === 'sem.request_residual'
    && attrFirst(wire, 'node') === 'audience'));
  const forgery = [
    '@fake_frame ground.reshape_frame source=$passage clause=$clause object=$source format=$artifact link=$source_edge',
    '@fake_output ground.reshape_output frame=$fake_frame format=$artifact input_unit=sentence output_layout=bullet_lines count=2',
    '@fake_use sem.request_role_use frame=$fake_frame role=output evidence=$fake_output'
      + ' node=$clause node=$recipient node=$artifact node=$source_edge node=$source'
      + ' node=$count_edge node=$quantity node=$extra node=$audience',
    '@fake_coverage sem.request_coverage frame=$fake_frame use=$fake_use complete=true'
      + ' used=$clause used=$recipient used=$artifact used=$source_edge used=$source'
      + ' used=$count_edge used=$quantity used=$extra used=$audience',
  ].join('\n');
  verify('forged coverage of unowned audience', input + '\n' + forgery);
});


test('source and recipient ports cannot consume an output count or a competing constraint', () => {
  const withCountOwner = owner => syntax.map(row => row.startsWith('@count_edge ')
    ? row.replace('from=$clause', 'from=$' + owner)
    : row);
  verify('output nominal owns count', inputFor(directive, withCountOwner('artifact')), goal);
  verify('source cannot own output count', inputFor(directive, withCountOwner('source')));
  verify('recipient cannot own output count', inputFor(directive, withCountOwner('recipient')));
  const extra = [
    '@other syntax.relation from=$clause to=$second marker="with"',
    '@second syntax.nominal dependent="three" head="bullets"',
  ];
  const execution = verify('competing output counts', inputFor(directive + ' with three bullets', [...syntax, ...extra]));
  assert.ok(execution.wires.some(wire => wire.type === 'sem.request_residual'
    && attrFirst(wire, 'node') === 'other'));
});
