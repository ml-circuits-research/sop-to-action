const storyRealizationCases = [];
const wires = (...lines) => lines.join('\n');

function example(stage, name, input, expected) {
  storyRealizationCases.push({ id: stage + '/verified-story/' + name, stage, family: 'verified-story', input, expected });
}

function frame(role = '', status = 'state_found', includeEvents = status === 'state_found') {
  const evidence = includeEvents ? ' step=$part.one step=$part.two' : '';
  return wires(
    '@request syntax.clause form=imperative verb="Write" complement=$noun',
    '@noun syntax.nominal dependent="a" head="story"',
    '@goal plan.artifact_goal source=$request object=$noun artifact=story',
    '@actor plan.actor_binding goal=$goal domain=named_character actor="Mira"' + role,
    '@scene state.problem domain=named_character entity="the fox cub" initial=cub_trapped target=cub_safe',
    '@action.one state.action domain=named_character event=locate_cub priority=0 requires=cub_trapped adds=opening_clear',
    '@action.two state.action domain=named_character event=guide_cub_out priority=0 requires=opening_clear adds=cub_safe',
    '@plan plan.state_plan goal=$goal binding=$actor problem=$scene status='
      + (status === 'state_found' ? 'ready' : status) + evidence,
    ...(includeEvents ? [
      '@part.one plan.state_step plan=$plan action=$action.one ordinal=1 before=cub_trapped after=cub_trapped after=opening_clear',
      '@part.two plan.state_step plan=$plan action=$action.two ordinal=2 previous=$part.one'
        + ' before=cub_trapped before=opening_clear after=cub_trapped after=cub_safe after=opening_clear',
    ] : []),
    '@result tool.state_result plan=$plan binding=$actor problem=$scene status=' + status + evidence,
  );
}

const expectedCompose = '@compose cnl.compose group=$result part=$part.one part=$part.two separator=" "';
example('result_to_reply', 'no-explicit-role-uses-plain-composition', frame(),
  expectedCompose + ' template=$story.answer');
example('result_to_reply', 'explicit-role-passed-to-outer-template', frame(' role="a hero"'),
  expectedCompose + ' template=$story.role field.actor="Mira" field.role="a hero"');
example('result_to_reply', 'unreachable-uses-scoped-refusal', frame('', 'state_unreachable'),
  '@request cnl.render input=$result input=$story.unreachable');
example('result_to_reply', 'no-verified-events-uses-invalid-refusal', frame('', 'state_found', false),
  '@request cnl.render input=$result input=$story.invalid');

const fragments = wires(
  '@fragment.one cnl.fragment group=$result source=$part.one template=$wording.one position=1 field.actor="Mira" field.entity="the fox cub"',
  '@fragment.two cnl.fragment group=$result source=$part.two template=$wording.two position=2 field.actor="Mira" field.entity="the fox cub"',
  '@wording.one cnl.fragment_template event=locate_cub pattern="{actor} found {entity}."',
  '@wording.two cnl.fragment_template event=guide_cub_out pattern="{actor} led {entity} out."',
);
const storyInputs = wires(
  frame(' role="a hero"'), fragments,
  '@outer cnl.template scope=story_role status=state_found pattern="{actor} was {role}. {content}"',
  '@compose cnl.compose group=$result template=$outer part=$part.one part=$part.two separator=" "'
    + ' field.actor="Mira" field.role="a hero" input=$result input=$outer input=$part.one input=$part.two'
    + ' input=$fragment.two input=$fragment.one input=$wording.two input=$wording.one',
);
const storyText = 'Mira was a hero. Mira found the fox cub. Mira led the fox cub out.';
const storyReply = '@reply chat.reply source=$result template=$outer result=state_found text="' + storyText + '"';
example('realization', 'ordered-fragments-share-parent-and-keep-role', storyInputs, storyReply);

const exact = (count, id = 'bound') =>
  '@' + id + ' plan.output_bound goal=$goal source=$noun unit=sentence min=' + count + ' max=' + count;
const bounded = '@compose cnl.bounded_compose group=$result part=$part.one part=$part.two bound=$bound'
  + ' template=$story.answer policy=$bounded.story_policy failure=$bounded.story_infeasible invalid=$story.invalid';
example('result_to_reply', 'count-refers-to-verified-parts', wires(frame(), exact(2)), bounded);
example('result_to_reply', 'count-includes-named-role', wires(frame(' role="a hero"'), exact(2)),
  bounded + ' intro=$bounded.story_intro field.actor="Mira" field.role="a hero"');
example('result_to_reply', 'conflicting-counts-have-one-refusal', wires(frame(), exact(2), exact(4, 'other')),
  '@answer cnl.render input=$result input=$bounded.story_infeasible');

const style = wires(
  '@policy cnl.sentence_policy separator="; " terminator="." joiner=" " max_clauses_per_sentence=2',
  '@success cnl.template status=state_found pattern="{content}"',
  '@failed cnl.template status=count_infeasible pattern="The number of sentences cannot be met."',
  '@invalid cnl.template status=state_invalid pattern="The composition is invalid."',
  '@compose cnl.bounded_compose group=$result part=$part.one part=$part.two bound=$bound'
    + ' template=$success policy=$policy failure=$failed invalid=$invalid'
    + ' input=$result input=$bound input=$policy input=$success input=$failed input=$invalid'
    + ' input=$part.one input=$part.two input=$fragment.one input=$fragment.two input=$wording.one input=$wording.two',
);
example('realization', 'bound-preserves-ordered-contents', wires(frame(), exact(2), fragments, style),
  '@reply chat.reply source=$result template=$success result=state_found text="Mira found the fox cub. Mira led the fox cub out."');
const refusalInputs = wires(frame(), exact(3), fragments, style);
const refusalReply = '@reply chat.reply source=$result template=$failed result=count_infeasible text="The number of sentences cannot be met."';
example('realization', 'no-padding-for-unattainable-minimum', refusalInputs, refusalReply);

example('session_export', 'delivered-story-retains-public-text-and-evidence',
  wires(storyInputs, storyReply, '@turn turn.context number=3'),
  '@artifact session.artifact kind=story text="' + storyText + '" turn=3 reply_id="reply" evidence_id="result"');
example('session_export', 'count-refusal-is-not-a-delivered-story',
  wires(refusalInputs, refusalReply, '@turn turn.context number=3'), '');

export { storyRealizationCases };
