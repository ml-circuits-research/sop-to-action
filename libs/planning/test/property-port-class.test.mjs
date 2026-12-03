import assert from 'node:assert/strict';
import test from 'node:test';
import { createStageRunner } from '../../evaluation/runner.mjs';

const fixtures = [
  ['country', 'Mount Etna'], ['birthplace', 'James Baldwin'], ['capital', 'Estonia'],
  ['currency', 'Laos'], ['author', 'Kindred'],
];
const q = JSON.stringify;
const runner = createStageRunner();

function request(verb, noun, label, frame, options = {}) {
  const modal = frame === 'modal-with' || frame === 'modal-recipient';
  const withEdge = frame === 'modal-with';
  const recipient = frame !== 'direct';
  const ports = recipient ? ' complement=$listener' + (withEdge ? '' : ' complement=$thing') : ' complement=$thing';
  const nounPhrase = 'the ' + noun + ' of ' + label;
  const text = (modal ? 'Could you ' : '') + verb + (recipient ? ' me ' : ' ')
    + (withEdge ? 'with ' : '') + nounPhrase + (options.extra ? ' for the report' : '') + (modal ? '?' : '.');
  return [
    '@turn turn.input text=' + q(text),
    '@ask syntax.clause form=' + (modal ? 'interrogative auxiliary="Could" subject=$speaker' : 'imperative')
      + ' verb=' + q(verb) + ports,
    '@thing syntax.nominal head=' + q(noun) + ' dependent="the"',
    '@entity syntax.nominal head=' + q(label),
    '@of syntax.relation marker="of" from=$thing to=$entity',
    modal && '@speaker syntax.nominal head=' + q(options.listener ?? 'you'),
    recipient && '@listener syntax.nominal head=' + q(options.recipient ?? 'me'),
    withEdge && '@with syntax.relation marker="with" from=$ask to=$thing',
    options.extra && '@report syntax.nominal head="report" dependent="the"',
    options.extra && '@for syntax.relation marker="for" from=$ask to=$report',
  ].filter(Boolean).join('\n');
}

function check(input, expected) {
  const result = runner.run({
    id: 'property-port', family: 'property-class', stage: 'syntax_to_plan', input, expected,
  });
  assert.equal(result.passed, true, result.error);
}

test('declared property nouns transfer across supply, recipient, and modal with frames', () => {
  for (const [noun, label] of fixtures) {
    for (const [verb, frame] of [
      ['Provide', 'direct'], ['Give', 'direct'], ['Provide', 'recipient'],
      ['Give', 'modal-recipient'], ['provide', 'modal-with'],
    ]) {
      check(request(verb, noun, label, frame),
        '@goal plan.goal source=$ask property_source=$of relation=' + noun + ' label=' + q(label));
    }
  }
});

test('property classification leaves descriptions intact and rejects unsupported scopes', () => {
  check(request('Provide', 'description', 'Laos', 'direct').replaceAll('the description', 'a description')
    .replace('head="description" dependent="the"', 'head="description" dependent="a"'),
  '@goal plan.goal source=$ask relation=description label="Laos"');
  for (const input of [
    request('Provide', 'population', 'Laos', 'direct'),
    request('Provide', 'description', 'Laos', 'direct')
      + '\n@overlap ground.property word="description" question="what" relation=description',
    request('provide', 'currency', 'Laos', 'modal-with', { recipient: 'Jordan' }),
    request('provide', 'currency', 'Laos', 'modal-with', { listener: 'I' }),
    request('provide', 'currency', 'Laos', 'modal-with', { extra: true }),
    request('Provide', 'currency', 'Laos', 'direct').replace('dependent="the"', 'dependent="former" dependent="the"'),
    request('Provide', 'currency', 'Laos', 'direct').replace('verb="Provide"', 'verb="Provide" negation="not"'),
  ]) check(input, '');
});
