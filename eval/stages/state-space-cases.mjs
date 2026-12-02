const wires = (...rows) => rows.flat().join('\n');
const cases = [];

function example(stage, name, input, expected, absent, withoutDefaults) {
  cases.push({ id: stage + '/state-space/' + name, stage, family: 'state-space', input, expected,
    ...(absent && { absent }), ...(withoutDefaults && { withoutDefaults }) });
}

const context = wires(
  '@clause syntax.clause form=imperative verb="Write" complement=$story',
  '@story syntax.nominal head="story"',
  '@goal plan.artifact_goal source=$clause object=$story artifact=story',
  '@actor plan.actor_binding goal=$goal domain=fixture_repair actor="Mara"',
  '@problem state.problem domain=fixture_repair initial=broken initial=parts target=working entity="a radio"',
);
const install = '@install state.action domain=fixture_repair event=install priority=1 requires=broken requires=parts adds=installed removes=broken';
const test = '@test state.action domain=fixture_repair event=test priority=1 requires=installed adds=working';
const inspect = '@inspect state.action domain=fixture_repair event=inspect priority=0 requires=broken adds=noted';
const unrelated = '@other state.action domain=unrelated event=ignore priority=0 requires=broken adds=working';
const first = '@first plan.state_step plan=$plan action=$install ordinal=1 before=broken before=parts after=installed after=parts';
const second = '@second plan.state_step plan=$plan action=$test ordinal=2 previous=$first before=installed before=parts after=installed after=parts after=working';
const ready = '@plan plan.state_plan goal=$goal binding=$actor problem=$problem status=ready step=$first step=$second';
const unavailable = '@plan plan.state_plan goal=$goal binding=$actor problem=$problem status=state_unreachable';

example('plan_refinement', 'earlier-action-establishes-a-required-fact',
  wires(context, test, inspect, install, unrelated), wires(first, second, ready));
example('plan_refinement', 'deleting-the-final-action-prevents-goal',
  wires(context, inspect, install, unrelated), unavailable, { plan: ['step'] });
example('plan_refinement', 'changing-the-precondition-prevents-goal',
  wires(context, inspect, install, test.replace('requires=installed', 'requires=missing_part')),
  unavailable, { plan: ['step'] });
example('plan_refinement', 'shorter-path-wins-over-preferred-first-action',
  wires(context, test, inspect, install,
    '@shortcut state.action domain=fixture_repair event=replace priority=99 requires=broken requires=parts adds=working'),
  wires(
    '@only plan.state_step plan=$plan action=$shortcut ordinal=1 before=broken before=parts after=broken after=parts after=working',
    ready.replace('step=$first step=$second', 'step=$only'),
  ));
example('plan_refinement', 'unresolved-domain-does-not-substitute',
  wires(context.replace('domain=fixture_repair actor=', 'domain=unknown actor='), install, test), '');
example('plan_refinement', 'multiple-requested-artifacts-have-no-plan',
  wires(context.replace('artifact=story', 'artifact=story count=2'), install, test), '');

const limited = unavailable.replace('state_unreachable', 'state_limit');
example('plan_refinement', 'depth-bound-does-not-claim-unreachability',
  wires(context, install, test, '@policy state.search_policy max_actions=8 max_states=12 max_steps=1'),
  limited, { plan: ['step'] }, ['state.policy.default']);
example('plan_refinement', 'state-bound-does-not-claim-unreachability',
  wires(context, install, test, '@policy state.search_policy max_actions=8 max_states=1 max_steps=8'),
  limited, { plan: ['step'] }, ['state.policy.default']);
example('plan_refinement', 'reachable-goal-uses-the-last-available-state-slot',
  wires(context, inspect,
    '@shortcut state.action domain=fixture_repair event=replace priority=0 requires=broken adds=working',
    '@policy state.search_policy max_actions=8 max_states=2 max_steps=8')
    .replace('event=inspect priority=0', 'event=inspect priority=1'),
  wires(
    '@only plan.state_step plan=$plan action=$shortcut ordinal=1 before=broken before=parts after=broken after=parts after=working',
    ready.replace('step=$first step=$second', 'step=$only'),
  ), undefined, ['state.policy.default']);
example('plan_refinement', 'contradictory-effects-cannot-license-a-plan',
  wires(context, install + ' adds=broken', test),
  unavailable.replace('state_unreachable', 'state_invalid'), { plan: ['step'] });
example('plan_refinement', 'equal-priority-paths-have-stable-order-independent-of-input',
  wires(context,
    '@z_first state.action domain=fixture_repair event=replace priority=10 requires=broken adds=working',
    '@a_second state.action domain=fixture_repair event=replace priority=10 requires=broken adds=working'),
  wires(
    '@only plan.state_step plan=$plan action=$a_second ordinal=1 before=broken before=parts after=broken after=parts after=working',
    ready.replace('step=$first step=$second', 'step=$only'),
  ));

const planContext = wires(context, install, test, inspect, unrelated, first, second, ready);
const invocation = '@call tool.state_execute input=$plan input=$problem input=$actor input=$first input=$second input=$inspect input=$install input=$test';
example('plan_to_tool', 'lower-ordered-plan-with-scoped-action-definitions', planContext, invocation);
const result = '@result tool.state_result plan=$plan problem=$problem binding=$actor';
example('tool_execution', 'replay-proves-preconditions-effects-and-final-state',
  wires(planContext, invocation), result + ' status=state_found step=$first step=$second final=installed final=parts final=working');
example('tool_execution', 'replay-rejects-tampered-effects',
  wires(planContext.replace('adds=installed removes=broken', 'adds=installed'), invocation),
  result + ' status=state_invalid', { result: ['step', 'final'] });
example('tool_execution', 'replay-rejects-permuted-steps',
  wires(planContext, invocation.replace('input=$first input=$second', 'input=$second input=$first')),
  result + ' status=state_invalid', { result: ['step', 'final'] });

export { cases as stateSpaceCases };
