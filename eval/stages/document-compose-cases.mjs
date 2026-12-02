const quote = JSON.stringify;
const format = 'letter';
const body = 'Opening sentence.\r\nUse {object} verbatim. 💡';
const draft = 'Dear Mira,\n\n' + body;
const heading = 'Dear Mira,\n\n';
const requestSentence = 'I am writing to request the agenda.';
const request = heading + requestSentence;
const directive = 'Draft a letter to Mira';
const marker = 'with this body';
const start = directive.length + marker.length + 3;
const head = [
  '@directive syntax.clause form=imperative verb="Draft" complement=$document',
  '@document syntax.nominal dependent="a" head="letter"',
  '@recipient syntax.nominal head="Mira"',
  '@address syntax.relation marker="to" from=$directive to=$recipient',
  '@goal plan.document_goal request=$turn clause=$directive artifact=$document format=' + format,
  '@audience plan.document_role goal=$goal role=audience value="Mira" evidence=$address target=$recipient',
];
const literalContext = [
  ...head,
  '@turn turn.input text=' + quote(directive + ' ' + marker + ': ' + body),
  '@passage turn.passage turn=$turn boundary="nlu.envelope.document"'
    + ` directive_end=${directive.length} marker_start=${directive.length + 1} marker_end=${start - 2}`
    + ` start=${start} end=${start + body.length} text=${quote(body)}`,
  '@content plan.document_role goal=$goal role=content evidence=$passage value=' + quote(body),
  '@ready plan.document_ready goal=$goal format=letter audience="Mira" content_role=$content content=' + quote(body),
];
const literalStep = '@step plan.document_step ready=$ready passage=$passage content=' + quote(body)
  + ' audience="Mira" audience_role=$audience layout=$document.letter.addressed';
const literalTemplate = '@document.layout.letter cnl.template scope=document_layout status=literal pattern="{heading}{content}"'
  + ' field.heading=audience budget.heading=structural unit.heading="Dear {audience},\\n\\n"';
const literalLayout = '@document.letter.addressed cnl.document_layout format=letter addressed=true address=salutation template=$document.layout.letter';

const actContext = [
  ...head,
  '@turn turn.input text=' + quote(directive + ' to request the agenda.'),
  '@predicate syntax.clause form=nonfinite verb="request" complement=$object',
  '@purpose syntax.relation marker="to" from=$directive to=$predicate',
  '@object syntax.nominal dependent="the" head="agenda"',
  '@action plan.document_act goal=$goal act=request object="the agenda" predicate=$predicate evidence=$purpose object_source=$object',
  '@ready plan.document_act_ready goal=$goal action=$action format=letter audience="Mira"',
];
const actStep = '@step plan.document_act_step ready=$ready object="the agenda" audience="Mira"'
  + ' audience_role=$audience layout=$document.request.letter.addressed';
const actTemplate = '@document.request.correspondence.dear cnl.template scope=document_act_layout status=composed'
  + ' pattern="{heading}{act_body}" field.act_body=object budget.act_body=sentence'
  + ' unit.act_body="I am writing to request {object}."'
  + ' field.heading=audience budget.heading=structural unit.heading="Dear {audience},\\n\\n"';
const actLayout = '@document.request.letter.addressed cnl.document_act_layout act=request format=letter addressed=true address=salutation'
  + ' template=$document.request.correspondence.dear';

export const documentComposeCases = [];
function example(stage, name, input, ...expected) {
  const family = 'document-compose';
  documentComposeCases.push({ id: [stage, family, name].join('/'), stage, family, input: input.join('\n'), expected: expected.join('\n') });
}
example('plan_refinement', 'literal-exact-passage', literalContext, literalStep);
example('plan_refinement', 'literal-ready-must-match-admitted-passage',
  literalContext.map((wire) => wire.startsWith('@passage ') ? wire.replace(quote(body), '"Other body."') : wire));
example('plan_refinement', 'bound-request', actContext, actStep);
example('plan_refinement', 'request-without-ready', actContext.slice(0, -1));

for (const scenario of [
  { name: 'literal', context: literalContext, step: literalStep, template: literalTemplate, layout: literalLayout,
    templateId: 'document.layout.letter', reply: draft },
  { name: 'composed', context: actContext, step: actStep, template: actTemplate, layout: actLayout,
    templateId: 'document.request.correspondence.dear', reply: request },
]) {
  const { name, context, step, template, layout, templateId, reply } = scenario;
  const proof = [...context, template, layout, step];
  const tool = '@call tool.template_render source=$step template=$' + templateId + ' input=$step input=$' + templateId;
  const composed = name === 'composed';
  const count = ' required_count=' + (composed ? 2 : 1);
  const result = '@result tool.template_result invocation=$call value=' + quote(reply) + count;
  const unitFacts = [
    '@call.unit.1 tool.template_unit result=$result field=audience budget=structural start=0 end=' + heading.length + ' text=' + quote(heading),
  ];
  const carried = [
    '@address_unit session.required_unit artifact=$artifact role=audience predicate=address argument="Mira" budget=structural start=0 end='
      + heading.length + ' text=' + quote(heading) + ' origin_id="call.unit.1" origin_turn=1',
  ];
  if (composed) {
    unitFacts.push('@call.unit.2 tool.template_unit result=$result field=object budget=sentence start=' + heading.length + ' end=' + reply.length + ' text=' + quote(requestSentence));
    carried.push('@act_unit session.required_unit artifact=$artifact role=communicative_intent predicate=request argument="the agenda" budget=sentence start='
      + heading.length + ' end=' + reply.length + ' text=' + quote(requestSentence) + ' origin_id="call.unit.2" origin_turn=1');
  }
  const replyTemplateId = 'document.reply.' + name;
  const replyTemplate = '@' + replyTemplateId + ' cnl.template scope=document status=document_' + name + ' pattern="{value}"';
  const render = '@render cnl.render input=$result input=$' + replyTemplateId;
  const realized = '@reply chat.reply text=' + quote(reply) + ' result=document_' + name + ' source=$result template=$' + replyTemplateId;

  example('plan_to_tool', name + '-template-inputs', proof, tool);
  example('plan_to_tool', name + '-requires-step', proof.slice(0, -1));
  example('tool_execution', name + '-interpolation', [...proof, tool], result, ...unitFacts);
  example('result_to_reply', name + '-specific-result', [...proof, tool, result], render);
  example('realization', name + '-with-tool-provenance', [...proof, tool, result, replyTemplate, render], realized);
  const exportProof = [...proof, tool, result, ...unitFacts, replyTemplate, realized, '@turn.context turn.context number=1'];
  example('session_export', name + '-artifact', exportProof,
    '@artifact session.artifact kind=letter text=' + quote(reply) + ' turn=1 reply_id="reply" evidence_id="result"' + count, ...carried);
  if (!composed) {
    example('session_export', 'literal-address-needs-rendered-unit', exportProof.filter(wire => wire !== unitFacts[0]));
    example('session_export', 'literal-address-needs-grounded-recipient', exportProof.map(wire =>
      wire.startsWith('@audience plan.document_role') ? wire.replace('value="Mira"', 'value="Nora"') : wire));
  }
}
example('result_to_reply', 'goal-without-execution', [...head, '@turn turn.input text=' + quote(directive + '.')],
  '@render cnl.render input=$goal input=$document.reply.unavailable');

function descriptiveRecipient(wires, determiner, noun) {
  const recipient = determiner + ' ' + noun;
  const offsetDifference = recipient.length - 'Mira'.length;
  return wires.map((wire) => {
    if (wire.startsWith('@turn ')) return wire.replace('to Mira', 'to ' + recipient);
    if (wire.startsWith('@passage ')) {
      return wire.replaceAll(/(directive_end|marker_start|marker_end|start|end)=(\d+)/gu,
        (_, key, offset) => key + '=' + (Number(offset) + offsetDifference));
    }
    return wire.replace('head="Mira"', `dependent="${determiner}" head="${noun}"`).replaceAll('"Mira"', quote(recipient));
  });
}

example('plan_refinement', 'literal-definite-recipient',
  descriptiveRecipient(literalContext, 'the', 'registrar'),
  ...descriptiveRecipient([literalStep.replace('letter.addressed', 'letter.recipient')], 'the', 'registrar'));
example('plan_refinement', 'composed-possessive-recipient',
  descriptiveRecipient(actContext, 'my', 'manager'),
  ...descriptiveRecipient([actStep.replace('letter.addressed', 'letter.recipient')], 'my', 'manager'));
