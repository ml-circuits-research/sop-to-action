import { attrFirst, formatSop } from '../../src/core/sop.mjs';
import { lexicalSpans } from '../../src/nlu/lexical-spans.mjs';

const body = 'The equipment arrives on Tuesday.\r\n  Keep the access road clear.';
const header = 'Write an email to Aleks';
const sourceMarker = 'using this text';
const prefix = (directive) => `${directive} ${sourceMarker}: `;
const quote = JSON.stringify;
const circuit = (...wires) => wires.join('\n');
const turn = (text) => '@turn turn.input text=' + quote(text);
const request = (verb = 'Write') => '@write syntax.clause form=imperative verb=' + quote(verb) + ' complement=$document';
const document = (format, ...dependents) => '@document syntax.nominal head=' + quote(format)
  + dependents.map((word) => ' dependent=' + quote(word)).join('');
const audience = circuit(
  '@to syntax.relation marker="to" from=$document to=$recipient',
  '@recipient syntax.nominal head="Aleks"',
);
const withPassage = (directive) => {
  const start = prefix(directive).length;
  const passage = '@body turn.passage turn=$turn boundary="nlu.envelope.document"'
    + ` directive_end=${directive.length} marker_start=${directive.length + 1} marker_end=${start - 2}`
    + ` start=${start} end=${start + body.length} text=${quote(body)}`;
  return circuit(turn(prefix(directive) + body), passage);
};
const goal = (format) => `@goal plan.document_goal request=$turn clause=$write artifact=$document format=${format}`;
const audienceRole = '@audience plan.document_role goal=$goal role=audience value="Aleks" evidence=$to target=$recipient';
const contentRole = '@content plan.document_role goal=$goal role=content evidence=$body value=' + quote(body);
const hole = (id, reason, evidence) => `@${id} plan.document_hole goal=$goal reason=${reason}` + (evidence ? ` evidence=$${evidence}` : '');

const fixture = (id, input, expected) => ({
  id: `syntax_to_plan/document-grounding/${id}`, stage: 'syntax_to_plan', family: 'document-grounding', input, expected,
});

const asking = (verb, link) => circuit(
  link,
  '@ask syntax.clause form=nonfinite verb=' + quote(verb),
  '@for syntax.relation marker="for" from=$ask to=$requested',
  '@requested syntax.nominal head="replacement" dependent="a"',
);
const act = '@act plan.document_act goal=$goal act=request object="a replacement" predicate=$ask evidence=$purpose object_source=$requested';
const actRole = '@act-role plan.document_role goal=$goal role=purpose evidence=$purpose target=$requested predicate=$ask value="request a replacement"';
const actReady = '@act-ready plan.document_act_ready goal=$goal action=$act format=email audience="Aleks"';

const qualifiedText = 'Write an email to Aleks to request a copy of the invoice.';
const qualifiedObject = 'a copy of the invoice';
const qualifiedSyntax = circuit(
  request(), document('email', 'an'), audience,
  '@purpose syntax.relation marker="to" from=$write to=$ask',
  '@ask syntax.clause form=nonfinite verb="request" complement=$requested',
  '@requested syntax.nominal head="copy" dependent="a"',
  '@of syntax.relation marker="of" from=$requested to=$invoice',
  '@invoice syntax.nominal head="invoice" dependent="the"',
);
const qualifiedSpans = lexicalSpans('turn', qualifiedText, qualifiedSyntax);
const objectStart = qualifiedText.indexOf(qualifiedObject);
const phraseSlots = 'turn=$turn root=$requested governor=$ask role=complement policy=$phrase-policy nominal=$requested nominal=$invoice relation=$of'
  + qualifiedSpans.filter((span) => ['requested', 'of', 'invoice'].includes(attrFirst(span, 'source')))
    .map((span) => ' span=$' + span.id).join('')
  + ` start=${objectStart} end=${objectStart + qualifiedObject.length} text=${quote(qualifiedObject)}`;
const qualifiedPhrase = '@phrase sem.nominal_phrase ' + phraseSlots;
const qualifiedInput = circuit(turn(qualifiedText), qualifiedSyntax, formatSop(qualifiedSpans),
  '@phrase-policy sem.nominal_phrase_policy marker="of" gap="^ *$"');

export const documentGroundingCases = [
  fixture('supplied-email', circuit(withPassage(header), request(), document('email', 'an'), audience),
    circuit(goal('email'), audienceRole, contentRole,
      '@ready plan.document_ready goal=$goal format=email audience="Aleks" content_role=$content content=' + quote(body))),
  fixture('requested-tone', circuit(turn('Write a professional email to Aleks.'), request(), document('email', 'a', 'professional'), audience),
    circuit(goal('email'), audienceRole,
      '@tone plan.document_role goal=$goal role=tone value="professional" evidence=$document',
      hole('missing', 'missing_content'), hole('tone-hole', 'unsupported_tone', 'tone'))),
  fixture('nominal-purpose', circuit(
    turn('Draft a post about the new opening.'), request('Draft'), document('post', 'a'),
    '@about syntax.relation marker="about" from=$write to=$topic',
    '@topic syntax.nominal head="opening" dependent="the" dependent="new"',
  ), circuit(goal('post'), '@purpose plan.document_role goal=$goal role=purpose value="the new opening" evidence=$about target=$topic',
    hole('missing', 'missing_content'), hole('purpose-hole', 'unverified_purpose', 'purpose'))),
  fixture('infinitival-purpose', circuit(
    turn('Write a letter to welcome the delegates.'), request(), document('letter', 'a'),
    '@to-purpose syntax.relation marker="to" from=$document to=$welcome',
    '@welcome syntax.clause form=nonfinite verb="welcome" complement=$target',
    '@target syntax.nominal head="delegates" dependent="the"',
  ), circuit(goal('letter'), '@purpose plan.document_role goal=$goal role=purpose value="to welcome the delegates" evidence=$to-purpose target=$target predicate=$welcome',
    hole('missing', 'missing_content'), hole('purpose-hole', 'unverified_purpose', 'purpose'))),
  fixture('additional-action', circuit(
    withPassage(header + ' and send it'), request(), document('email', 'an'), audience,
    '@group syntax.coordination conjunct=$write conjunct=$send conjunction="and"',
    '@send syntax.clause form=imperative verb="send" complement=$it',
    '@it syntax.nominal head="it"',
  ), circuit(goal('email'), audienceRole, contentRole,
    hole('extra-clause', 'unbound_scope', 'send'), hole('extra-object', 'unbound_scope', 'it'), hole('coordination', 'unbound_scope', 'group'))),
  fixture('participial-request', circuit(
    turn('Write an email to Aleks asking for a replacement.'), request(), document('email', 'an'), audience,
    asking('asking', '@purpose syntax.relation from=$document to=$ask'),
  ), circuit(goal('email'), audienceRole, act + ' object_relation=$for', actRole, actReady)),
  {
    ...fixture('request-without-lexical-frame', circuit(
      turn('Write an email to Aleks asking for a replacement.'), request(), document('email', 'an'), audience,
      asking('asking', '@purpose syntax.relation from=$document to=$ask'),
    ), circuit(goal('email'), audienceRole, hole('missing', 'missing_content'),
      hole('extra-clause', 'unbound_scope', 'ask'), hole('extra-object', 'unbound_scope', 'requested'),
      hole('extra-link', 'unbound_scope', 'purpose'), hole('extra-for', 'unbound_scope', 'for'))),
    withoutDefaults: ['document.frame.asking'],
  },
  fixture('infinitival-request', circuit(
    turn('Write an email to Aleks to request a replacement.'), request(), document('email', 'an'), audience,
    '@purpose syntax.relation marker="to" from=$write to=$ask',
    '@ask syntax.clause form=nonfinite verb="request" complement=$requested',
    '@requested syntax.nominal head="replacement" dependent="a"',
  ), circuit(goal('email'), audienceRole, act, actRole, actReady)),

  fixture('qualified-request', circuit(qualifiedInput, qualifiedPhrase),
    circuit(goal('email'), audienceRole,
      act.replace('a replacement', qualifiedObject) + ' object_phrase=$phrase object_qualifier_nominal=$invoice object_qualifier=$of',
      actRole.replace('a replacement', qualifiedObject), actReady)),
  ...[
    ['wrong-governor', qualifiedPhrase.replace('governor=$ask', 'governor=$write')],
    ['wrong-role', qualifiedPhrase.replace('role=complement', 'role=subject')],
  ].map(([id, phrase]) => fixture(id, circuit(qualifiedInput, phrase),
    circuit(goal('email'), audienceRole, hole('missing', 'missing_content'),
      hole('uncovered-act', 'unbound_scope', 'ask'), hole('uncovered-object', 'unbound_scope', 'requested'),
      hole('uncovered-target', 'unbound_scope', 'invoice'), hole('uncovered-purpose', 'unbound_scope', 'purpose'),
      hole('uncovered-qualifier', 'unbound_scope', 'of')))),
  fixture('ambiguous-qualified-request', circuit(qualifiedInput, qualifiedPhrase, '@candidate sem.nominal_phrase ' + phraseSlots),
    circuit(goal('email'), audienceRole, hole('missing', 'missing_content'),
      hole('uncovered-act', 'unbound_scope', 'ask'), hole('uncovered-object', 'unbound_scope', 'requested'),
      hole('uncovered-target', 'unbound_scope', 'invoice'), hole('uncovered-purpose', 'unbound_scope', 'purpose'),
      hole('uncovered-qualifier', 'unbound_scope', 'of'))),
  fixture('act-with-unbound-scope', circuit(
    turn('Write an email to Aleks asking for a replacement and send it.'), request(), document('email', 'an'), audience,
    asking('asking', '@purpose syntax.relation from=$document to=$ask'),
    '@group syntax.coordination conjunct=$write conjunct=$send conjunction="and"',
    '@send syntax.clause form=imperative verb="send" complement=$it',
    '@it syntax.nominal head="it"',
  ), circuit(goal('email'), audienceRole, act + ' object_relation=$for', actRole,
    hole('extra-clause', 'unbound_scope', 'send'), hole('extra-object', 'unbound_scope', 'it'), hole('coordination', 'unbound_scope', 'group'))),
  fixture('distinct-content-and-act', circuit(
    withPassage(header + ' asking for a replacement'), request(), document('email', 'an'), audience,
    asking('asking', '@purpose syntax.relation from=$document to=$ask'),
  ), circuit(goal('email'), audienceRole, contentRole, act + ' object_relation=$for', actRole,
    hole('unverified-act', 'unverified_purpose', 'purpose'))),
  fixture('quoted-directive', circuit(turn('“Write an email to Aleks.”'), request(), document('email', 'an'), audience), ''),
];
