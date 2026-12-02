const source = [
  '@turn turn.input text="Expand contractions: one example."',
  '@directive syntax.clause form=imperative verb="Expand" complement=$terms',
  '@terms syntax.nominal head="contractions"',
  '@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=19 start=21 end=33 text="one example."',
].join('\n');

const goal = (requirement) => '@goal plan.edit_goal source=$directive passage=$passage requirement=' + requirement;
const wires = (...lines) => lines.join('\n');
const step = (method, claim) => '@step plan.edit_step goal=$goal passage=$passage method=$' + method
  + ' policy=$edit.prose claim=' + claim;
const fixture = (stage, name, input, expected, omitted) => ({
  id: stage + '/span-edit-method/' + name, family: 'span-edit-method', stage, input, expected,
  ...(omitted && { withoutDefaults: omitted }),
});

const samplePolicy = '@policy tool.edit_policy boundary=word quotes=literal max_chars=1000 max_candidates=8';
const sampleRule = '@lexeme tool.edit_rule family=fixture from="one" to="two"';
const method = '@method plan.edit_method requirement=expand_contractions family=fixture policy=$policy claim=literal_edit';
const seeded = wires(source, goal('expand_contractions'), samplePolicy, sampleRule, method,
  '@step plan.edit_step goal=$goal passage=$passage method=$method policy=$policy rule=$lexeme claim=literal_edit');

export const editPipelineCases = [
  fixture('plan_refinement', 'lexical-expansion', wires(source, goal('expand_contractions')), step('edit.expansion', 'literal_edit')),
  fixture('plan_refinement', 'formal-edit-is-partial', wires(source, goal('formal_register')), step('edit.formal', 'partial_edit')),
  fixture('plan_refinement', 'professional-edit-retains-distinct-goal', wires(source, goal('professional_register')),
    step('edit.professional', 'partial_edit')),
  fixture('plan_refinement', 'method-with-no-applicable-rule-family',
    wires(source, goal('expand_contractions'), samplePolicy, method), '', ['edit.expansion']),
  fixture('plan_refinement', 'competing-methods-abstain',
    wires(source, goal('expand_contractions'), samplePolicy, sampleRule, method), ''),
  fixture('plan_to_tool', 'only-selected-rules-reach-scanner', seeded,
    '@scan tool.edit_scan plan=$step passage=$passage policy=$policy rule=$lexeme input=$step input=$passage input=$policy input=$lexeme'),
  fixture('result_to_reply', 'verified-literal-result-uses-source-text',
    wires(seeded, '@span tool.edit_span passage=$passage rule=$lexeme start=0 end=3 original="one" replacement="two"',
      '@result tool.edit_result plan=$step passage=$passage status=changed span=$span text="two example."'),
    '@render cnl.render input=$result input=$edit.changed'),
  fixture('result_to_reply', 'explicit-ambiguity-has-no-success-message',
    wires(seeded, '@result tool.edit_result plan=$step passage=$passage status=ambiguous'),
    '@render cnl.render input=$result input=$edit.ambiguous'),
  fixture('session_export', 'literal-edit-retains-exact-public-text',
    wires(seeded, '@turn.context turn.context number=2',
      '@span tool.edit_span passage=$passage rule=$lexeme start=0 end=3 original="one" replacement="two"',
      '@result tool.edit_result plan=$step passage=$passage status=changed span=$span text="two example."',
      '@template cnl.template scope=edit status=edit_changed pattern="{text}"',
      '@reply chat.reply source=$result template=$template result=edit_changed text="two example."'),
    '@artifact session.artifact kind=edited_text text="two example." turn=2 reply_id="reply" evidence_id="result"'),
];
