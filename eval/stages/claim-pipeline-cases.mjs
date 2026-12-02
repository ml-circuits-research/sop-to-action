const q = JSON.stringify;

const method = '$claims.same_scope';
const fields = ['subject_key', 'predicate_key', 'polarity'];
const methodWire = '@claims.same_scope plan.claim_method reading=shared_scope subject_field=subject_key'
  + ' predicate_field=predicate_key polarity_field=polarity';
const step = '@claim.step plan.claim_step pair=$claim.pair method=' + method + ' first=$first second=$second';
const firstBody = 'The lantern is a signal';

function sourceContext({ subject = 'lantern', predicate = 'signal', polarity = 'negative', otherTurn = false } = {}) {
  const secondBody = 'The ' + subject + ' is ' + (polarity === 'negative' ? 'not ' : '') + 'a ' + predicate;
  return {
    secondBody,
    wires: [
      '@turn turn.input text=' + q(firstBody + '. ' + secondBody + '. Do these statements contradict?'),
      ...(otherTurn ? ['@history turn.input text=' + q(secondBody + '.') ] : []),
      '@request syntax.clause form=interrogative verb="contradict"',
      '@a syntax.clause form=declarative verb="is" subject=$a.subj complement=$a.pred',
      '@a.subj syntax.nominal head="lantern" dependent="The"',
      '@a.pred syntax.nominal head="signal" dependent="a"',
      '@b syntax.clause form=declarative verb="is" subject=$b.subj complement=$b.pred'
        + (polarity === 'negative' ? ' negation="not"' : ''),
      '@b.subj syntax.nominal head=' + q(subject) + ' dependent="The"',
      '@b.pred syntax.nominal head=' + q(predicate) + ' dependent="a"',
      '@first plan.claim_assertion turn=$turn source=$a subject=$a.subj predicate=$a.pred ordinal=1 body='
        + q(firstBody) + ' subject_key="the lantern" predicate_key="signal" polarity=positive',
      '@second plan.claim_assertion turn=' + (otherTurn ? '$history' : '$turn')
        + ' source=$b subject=$b.subj predicate=$b.pred ordinal=2 body=' + q(secondBody)
        + ' subject_key=' + q('the ' + subject) + ' predicate_key=' + q(predicate) + ' polarity=' + polarity,
      '@claim.pair plan.claim_pair turn=$turn request=$request first=$first second=$second reading=shared_scope',
    ],
  };
}

function fieldCall(id, field, swap = false) {
  const [left, right] = swap ? ['$second', '$first'] : ['$first', '$second'];
  return '@' + id + ' tool.field_compare left=' + left + ' right=' + right + ' field=' + field
    + ' input=' + left + ' input=' + right;
}

function comparison(id, field, status, swapResult = false, swapCall = false) {
  const [left, right] = swapResult ? ['$second', '$first'] : ['$first', '$second'];
  return [
    fieldCall(id + '.call', field, swapCall),
    '@' + id + ' tool.field_comparison activation=$' + id + '.call left=' + left + ' right=' + right
      + ' field=' + field + ' status=' + status,
  ];
}

const fallback = '@render cnl.render input=$turn input=$template.unsupported';
export const claimPipelineCases = [];

function example(stage, name, input, expected, withoutDefaults) {
  const family = 'claim-pipeline';
  claimPipelineCases.push({
    id: [stage, family, name].join('/'), stage, family, input: input.join('\n'), expected: expected.join('\n'),
    ...(withoutDefaults ? { withoutDefaults } : {}),
  });
}

const baseline = sourceContext().wires;

example('plan_refinement', 'shared-scope-method-selects-ordered-assertions', baseline, [step]);
example('plan_refinement', 'competing-shared-scope-methods-do-not-select', [
  ...baseline,
  '@competing plan.claim_method reading=shared_scope subject_field=subject_key predicate_field=predicate_key polarity_field=polarity',
], []);
example('plan_refinement', 'shared-scope-without-method', baseline, [], ['claims.same_scope']);
example('plan_refinement', 'second-assertion-must-belong-to-same-turn', sourceContext({ otherTurn: true }).wires, []);
example('plan_refinement', 'method-fields-must-be-distinct', [
  ...baseline,
  '@claims.same_scope plan.claim_method reading=shared_scope subject_field=subject_key predicate_field=subject_key polarity_field=polarity',
], [], ['claims.same_scope']);

example('plan_to_tool', 'lower-exactly-three-ordered-scalar-comparisons', [
  ...baseline, methodWire, step,
], fields.map((field) => fieldCall('compare.' + field, field)));

example('plan_to_tool', 'self-pair-is-not-lowered', [
  ...baseline, methodWire, step.replace('second=$second', 'second=$first'),
], []);
example('plan_to_tool', 'step-order-must-match-pair-ownership', [
  ...baseline, methodWire, step.replace('first=$first second=$second', 'first=$second second=$first'),
], []);

function result(name, options, states, outcome, { omit, swapResult, swapCall, duplicate } = {}) {
  const { wires, secondBody } = sourceContext(options);
  const inputs = states.flatMap((status, index) => index === omit ? [] : comparison(
    'comparison.' + index, fields[index], status, index === swapResult, index === swapCall,
  ));
  if (duplicate !== undefined) inputs.push(...comparison('duplicate', fields[duplicate], 'different'));
  const templates = { claim_opposition: 'opposed', claim_agreement: 'agree', claim_inconclusive: 'unknown' };
  const outputs = outcome ? [
    '@assessment cnl.claim_assessment step=$claim.step pair=$claim.pair first=$first second=$second'
      + ' subject_test=$comparison.0 predicate_test=$comparison.1 polarity_test=$comparison.2'
      + ' first_body=' + q(firstBody) + ' second_body=' + q(secondBody) + ' status=' + outcome,
    '@render cnl.render input=$assessment input=$claims.' + templates[outcome],
  ] : options.otherTurn ? [] : [fallback];
  example('result_to_reply', name, [...wires, methodWire, step, ...inputs], outputs,
    options.otherTurn ? ['template.unsupported'] : undefined);
}

result('opposition-retains-all-three-evidence-wires', {}, ['equal', 'equal', 'different'], 'claim_opposition');
result('agreement-requires-equal-polarity', { polarity: 'positive' }, ['equal', 'equal', 'equal'], 'claim_agreement');
result('different-subject-with-opposed-polarity-is-inconclusive', { subject: 'beacon' },
  ['different', 'equal', 'different'], 'claim_inconclusive');
result('different-predicate-with-opposed-polarity-is-inconclusive', { predicate: 'decoration' },
  ['equal', 'different', 'different'], 'claim_inconclusive');
result('unavailable-polarity-is-inconclusive', {}, ['equal', 'equal', 'unavailable'], 'claim_inconclusive');
result('missing-comparison-cannot-support-assessment', {}, ['equal', 'equal', 'different'], null, { omit: 1 });
result('reversed-comparison-result-cannot-support-assessment', {}, ['equal', 'equal', 'different'], null, { swapResult: 2 });
result('reversed-comparison-activation-cannot-support-assessment', {}, ['equal', 'equal', 'different'], null, { swapCall: 2 });
result('multiple-conflicting-results-cannot-support-assessment', {}, ['equal', 'equal', 'different'], null, { duplicate: 0 });
result('cross-turn-evidence-cannot-support-assessment', { otherTurn: true }, ['equal', 'equal', 'different'], null);
