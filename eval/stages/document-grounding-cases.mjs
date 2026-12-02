const body = 'The equipment arrives on Tuesday.\r\n  Keep the access road clear.';
const header = 'Write an email to Aleks';
const sourceMarker = 'using this text';
const prefix = `${header} ${sourceMarker}: `;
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
const passage = '@body turn.passage turn=$turn boundary="nlu.envelope.document"'
  + ` directive_end=${header.length} marker_start=${header.length + 1} marker_end=${prefix.length - 2}`
  + ` start=${prefix.length} end=${prefix.length + body.length} text=${quote(body)}`;
const goal = (format) => `@goal plan.document_goal request=$turn clause=$write artifact=$document format=${format}`;
const audienceRole = '@audience plan.document_role goal=$goal role=audience value="Aleks" evidence=$to target=$recipient';
const contentRole = '@content plan.document_role goal=$goal role=content evidence=$body value=' + quote(body);
const hole = (id, reason, evidence) => `@${id} plan.document_hole goal=$goal reason=${reason}` + (evidence ? ` evidence=$${evidence}` : '');

const fixture = (id, input, expected) => ({
  id: `syntax_to_plan/document-grounding/${id}`, stage: 'syntax_to_plan', family: 'document-grounding', input, expected,
});

export const documentGroundingCases = [
  fixture('supplied-email', circuit(turn(prefix + body), request(), document('email', 'an'), audience, passage),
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
    turn('Write an email to Aleks and send it ' + sourceMarker + ': ' + body), request(), document('email', 'an'), audience,
    passage.replaceAll(/(directive_end|marker_start|marker_end|start|end)=(\d+)/gu, (_, key, offset) => key + '=' + (+offset + ' and send it'.length)),
    '@group syntax.coordination conjunct=$write conjunct=$send conjunction="and"',
    '@send syntax.clause form=imperative verb="send" complement=$it',
    '@it syntax.nominal head="it"',
  ), circuit(goal('email'), audienceRole, contentRole,
    hole('extra-clause', 'unbound_scope', 'send'), hole('extra-object', 'unbound_scope', 'it'), hole('coordination', 'unbound_scope', 'group'))),
  fixture('quoted-directive', circuit(turn('“Write an email to Aleks.”'), request(), document('email', 'an'), audience), ''),
];
