import { fixtureCollection, q, ref, sop, wire, turnText, alter, remove, passage } from '../../../evaluation/circuit-fixtures.mjs';
import { loadLegacyStageCase } from '../../../evaluation/legacy-fixture.mjs';

const { cases, add } = fixtureCollection();

const turnNumber = number => wire('now', 'turn.context', { number });
const artifactWire = ({ id = 'artifact', kind, text, number = 7, reply = 'reply', evidence = 'result', required }) =>
  wire(id, 'session.artifact', {
    kind, text: q(text), turn: number, reply_id: q(reply), evidence_id: q(evidence), required_count: required,
  });
const unitWire = ({ id = 'unit', artifact = 'artifact', role, predicate, argument, budget, text, start, end, origin, originTurn = 7 }) =>
  wire(id, 'session.required_unit', {
    artifact: ref(artifact), role, predicate, argument: q(argument), budget, text: q(text),
    start, end, origin_id: q(origin), origin_turn: originTurn,
  });
const replyWires = (text, status, scope) => sop(
  wire('reply.template', 'cnl.template', { scope, status, pattern: q('{text}') }),
  wire('reply', 'chat.reply', { source: '$result', template: '$reply.template', result: status, text: q(text) }),
);

function sessionCase(family, name, fixture, change = {}) {
  add('session_export', family, name, {
    context: change.context ?? fixture.context,
    input: change.input ?? fixture.input,
    expected: change.expected ?? fixture.expected,
    exact: true,
  });
}

const artifactProof = (kind, text, context, evidence, status, scope, options = {}) => ({
  context, input: sop(evidence, replyWires(text, status, scope)),
  expected: artifactWire({ kind, text, ...options }), kind, text,
});

function factualArtifact(kind, label, text, number = 7) {
  const relation = kind === 'definition' ? 'kind_definition' : 'description';
  const context = sop(
    turnNumber(number), '@clause syntax.clause form=interrogative verb="is" subject=$label',
    '@label syntax.nominal head=' + q(label), '@method plan.method operation=lookup limit=1',
    wire('goal', 'plan.goal', { source: '$clause', relation, label: q(label) }),
    wire('step', 'plan.step', { goal: '$goal', method: '$method', operation: 'lookup', limit: 1,
      relation, label: q(label.toLowerCase()) }),
  );
  const evidence = sop(
    wire('record', 'kb.record', { label: q(label), relation, value: q(text), source: 'fixture', source_id: q('source:record') }),
    wire('result', 'tool.result', { step: '$step', status: 'found', relation, evidence: '$record', label: q(label), value: q(text) }),
  );
  return artifactProof(kind, text, context, evidence, 'found', undefined, { number });
}

function excerptArtifact(kind, text, number = 7) {
  const context = sop(turnNumber(number),
    '@clause syntax.clause form=imperative verb="Describe" complement=$noun', '@noun syntax.nominal head="lighthouse"',
    '@method plan.method operation=lookup limit=1', '@lookup.goal plan.goal source=$clause relation=description label="lighthouse"',
    '@lookup.step plan.step goal=$lookup.goal method=$method operation=lookup limit=1 relation=description label="lighthouse"',
    wire('goal', 'plan.artifact_goal', { source: '$clause', object: '$noun', artifact: kind }),
    '@bound plan.output_bound goal=$goal source=$noun unit=sentence min=1 max=1');
  const evidence = sop(
    wire('record', 'kb.record', { label: q('lighthouse'), relation: 'description', value: q(text + ' The beacon still operates.'),
      source: 'fixture', source_id: q('source:excerpt') }),
    wire('lookup', 'tool.result', { step: '$lookup.step', status: 'found', relation: 'description', label: q('lighthouse'),
      value: q(text + ' The beacon still operates.'), evidence: '$record' }),
    wire('part', 'cnl.source_span', { source: '$record', start: 0, end: text.length, text: q(text) }),
    wire('result', 'cnl.excerpt_result', { lookup: '$lookup', source: '$record', bound: '$bound', text: q(text),
      span: '$part', status: 'excerpt_found' }),
  );
  return artifactProof(kind, text, context, evidence, 'excerpt_found', 'excerpt', { number });
}

function storyArtifact(text, scope = 'story', number = 7) {
  const context = sop(turnNumber(number),
    '@clause syntax.clause form=imperative verb="Write" complement=$noun',
    '@noun syntax.nominal head="story"',
    '@goal plan.artifact_goal source=$clause object=$noun artifact=story',
    '@scene state.problem domain=named_character entity="a fox cub" initial=lost target=safe',
    '@action.1 state.action domain=named_character event=locate priority=0 requires=lost adds=found',
    '@action.2 state.action domain=named_character event=guide priority=0 requires=found adds=safe',
    '@plan plan.state_plan goal=$goal binding=$actor problem=$scene status=ready step=$step.1 step=$step.2',
    '@step.1 plan.state_step plan=$plan action=$action.1 ordinal=1 before=lost after=lost after=found',
    '@step.2 plan.state_step plan=$plan action=$action.2 ordinal=2 previous=$step.1 before=lost before=found after=lost after=found after=safe',
    wire('actor', 'plan.actor_binding', { goal: '$goal', domain: 'named_character', actor: q('Noor'),
      role: scope === 'story_role' ? q('a guide') : undefined }),
  );
  return artifactProof('story', text, context, wire('result', 'tool.state_result', {
    plan: '$plan', problem: '$scene', binding: '$actor', status: 'state_found', step: ['$step.1', '$step.2'],
  }), 'state_found', scope, { number });
}

function extractArtifact(text, mode = 'max', prior, units = [], number = 7) {
  const harvest = prior ? '$prior' : '$passage';
  const header = 'Extract one sentence';
  const body = text + ' The rest was extraneous.';
  const context = sop(turnNumber(number),
    prior ? artifactWire({ ...prior, id: 'prior' }) : sop(turnText(header + ': ' + body), passage(body, header, 'nlu.envelope.extract')),
    units.map(unit => unitWire({
      ...unit, id: 'old.' + unit.id, artifact: 'prior',
      start: unit.priorStart ?? unit.start, end: unit.priorEnd ?? unit.end,
    })));
  const evidence = sop(
    wire('segment', 'tool.segment_extract', { input: harvest }),
    wire('select', 'tool.select_extract', { input: [harvest, '$span'], invocation: '$segment', status: 'ready' }),
    wire('span', 'tool.source_sentence', { passage: harvest, start: 0, end: text.length, text: q(text) }),
    wire('selection', 'tool.extract_selection', {
      invocation: '$select', passage: prior ? '$prior' : '$passage', status: 'extract_found', mode, limit: 1,
      strict_reduction: prior ? true : undefined, span: '$span',
    }),
    wire('result', 'tool.extract_result', { selection: '$selection', status: 'extract_found', value: q(text),
      required_count: prior?.required }),
    units.map(unit => wire('copy.' + unit.id, 'tool.extract_required_unit', {
      result: '$result', requirement: ref('old.' + unit.id), text: q(unit.text), start: unit.start, end: unit.end,
    })),
  );
  const proof = artifactProof(prior?.kind ?? 'summary', text, context, evidence, 'extract_found', prior ? 'artifact_revision' : 'extract',
    { required: prior?.required, number });
  proof.expected = sop(proof.expected, units.map(unit => unitWire({ ...unit, artifact: 'artifact' })));
  return proof;
}

function editArtifact(text, number = 7) {
  const header = 'Expand contractions';
  const source = "We're ready. We'll leave.\r\n🗺";
  const context = sop(turnNumber(number), turnText(header + ': ' + source), passage(source, header, 'nlu.envelope.edit'),
    '@clause syntax.clause form=imperative verb="Expand"',
    '@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions',
    '@policy tool.edit_policy boundary=word quotes=literal max_chars=1000 max_candidates=8',
    '@method plan.edit_method requirement=expand_contractions family=fixture policy=$policy claim=literal_edit',
    `@rule.1 tool.edit_rule family=fixture from="We're" to="We are"`,
    `@rule.2 tool.edit_rule family=fixture from="We'll" to="We will"`,
    `@span.1 tool.edit_span passage=$passage rule=$rule.1 start=0 end=5 original="We're" replacement="We are"`,
    `@span.2 tool.edit_span passage=$passage rule=$rule.2 start=13 end=18 original="We'll" replacement="We will"`,
    '@editor plan.edit_step goal=$goal passage=$passage method=$method policy=$policy rule=$rule.1 rule=$rule.2 claim=literal_edit');
  return artifactProof('edited_text', text, context, wire('result', 'tool.edit_result', {
    plan: '$editor', passage: '$passage', status: 'changed', span: ['$span.1', '$span.2'], text: q(text),
  }), 'edit_changed', 'edit', { number });
}

const summary = extractArtifact('The main gate reopened.', 'max');
const revision = extractArtifact('The previous note still applies.', 'exact',
  { kind: 'note', text: 'The previous note still applies. This part can go.', number: 4, reply: 'older', evidence: 'older.result' });
const protectedHeading = {
  id: 'address', role: 'audience', predicate: 'address', argument: 'Aida', budget: 'structural',
  text: 'Dear Aida,\n\n', start: 0, end: 12, origin: 'template.address', originTurn: 4,
};
const protectedSentence = {
  id: 'intent', role: 'communicative_intent', predicate: 'request', argument: 'the amended agenda', budget: 'sentence',
  text: 'Please send the amended agenda.', start: 12, end: 43, origin: 'template.intent', originTurn: 4,
};
const protectedRevision = extractArtifact(protectedHeading.text + protectedSentence.text, 'max', {
  kind: 'letter', text: protectedHeading.text + protectedSentence.text + '\nA lengthy background detail.',
  number: 4, required: 2, reply: 'older', evidence: 'older.result',
}, [protectedHeading, protectedSentence]);
const actualDefinition = factualArtifact('definition', 'mycelium', 'The network of filaments in a fungus.');
const fullDescription = factualArtifact('description', 'Café Meridian', 'Café Meridian serves “house blend” coffee. ☕');
const limitedDescription = excerptArtifact('description', 'The fog lifted by dawn.');
const limitedParagraph = excerptArtifact('paragraph', 'Oars creaked while the current carried the ferry.');
const reportedEdit = editArtifact('We are ready. We will leave.\r\n🗺');
const resolvedStory = storyArtifact('Noor found the cub. Noor led it to shelter.');
const namedStory = storyArtifact('Noor was a guide. Noor led the cub to shelter.', 'story_role', 11);

for (const [name, fixture] of [
  ['description', fullDescription], ['definition', actualDefinition], ['bounded-description', limitedDescription],
  ['bounded-paragraph', limitedParagraph], ['summary-maximum', summary],
  ['summary-exact', extractArtifact('One crane remained.', 'exact')], ['literal-edit', reportedEdit],
  ['plain-story', resolvedStory], ['story-with-named-role', namedStory],
  ['unprotected-revision', revision], ['protected-revision', protectedRevision],
]) {
  sessionCase('delivered-artifact-routes', name, fixture);
  sessionCase('export-addresses-current-turn', name + '-no-turn', fixture,
    { context: remove(fixture.context, 'now'), expected: '' });
  sessionCase('export-addresses-current-turn', name + '-new-turn', fixture, {
    context: alter(fixture.context, 'now', { number: 19 }), expected: fixture.expected.replace(/\bturn=(7|11)\b/u, 'turn=19'),
  });
  sessionCase('export-requires-published-reply', name + '-no-public-reply', fixture,
    { input: remove(fixture.input, 'reply'), expected: '' });
  sessionCase('export-requires-published-reply', name + '-foreign-result', fixture, {
    input: sop(alter(fixture.input, 'reply', { source: '$unknown.result' }),
      '@unknown.result tool.arithmetic_value root=true status=found value="7"'), expected: '',
  });
}

for (const [name, fixture, id, changes] of [
  ['record-text-mismatch', fullDescription, 'record', { value: q('Original text differs.') }],
  ['description-record-label-mismatch', fullDescription, 'record', { label: q('Other Café') }],
  ['factual-reply-was-wrapped', fullDescription, 'reply', { text: q('Here is the description: ' + fullDescription.text) }],
  ['definition-several-records', actualDefinition, 'result', { evidence: ['$record', '$record.duplicate'] }],
  ['incorrect-definition-relation', actualDefinition, 'result', { relation: 'description' }],
  ['wrong-excerpt-status', limitedDescription, 'result', { status: 'excerpt_short' }],
  ['excerpt-does-not-exhibit-a-sourced-span', limitedDescription, 'result', { span: undefined }],
  ['summary-selection-does-not-exhibit-a-sourced-span', summary, 'selection', { span: undefined }],
  ['summary-selection-was-limited', summary, 'selection', { status: 'extract_limit' }],
  ['summary-reply-is-an-exact-mismatch', summary, 'reply', { text: q('The gate reopened.') }],
  ['literal-edit-has-no-edited-span', reportedEdit, 'result', { span: undefined }],
  ['literal-edit-result-is-a-refusal', reportedEdit, 'result', { status: 'unchanged' }],
  ['story-no-delivered-events', resolvedStory, 'result', { step: undefined }],
  ['story-unreachable-is-not-a-delivered-artifact', namedStory, 'result', { status: 'state_unreachable' }],
  ['revision-no-source-reduction', revision, 'selection', { strict_reduction: false }],
  ['protected-revision-wrong-required-count', protectedRevision, 'result', { required_count: 1 }],
]) {
  const input = alter(fixture.input, id, changes);
  const extraEvidence = name === 'definition-several-records'
    && '@record.duplicate kb.record label="mycelium" relation=kind_definition value="The network of filaments in a fungus." source=fixture source_id="source:second"';
  sessionCase('export-rejects-crossed-or-failed-evidence', name, fixture, { input: sop(input, extraEvidence), expected: '' });
}
sessionCase('export-rejects-crossed-or-failed-evidence', 'partial-edit-has-no-literal-edit-export', reportedEdit, {
  context: alter(reportedEdit.context, 'editor', { claim: 'partial_edit' }), expected: '',
});
sessionCase('export-rejects-crossed-or-failed-evidence', 'story-template-scope-is-foreign', namedStory, {
  input: alter(namedStory.input, 'reply.template', { scope: 'other' }), expected: '',
});
const removedPreamble = 'Context is available on the noticeboard.\n';
const rebasedRevision = extractArtifact(protectedHeading.text + protectedSentence.text, 'max', {
  kind: 'letter', text: protectedHeading.text + removedPreamble + protectedSentence.text,
  number: 4, required: 2, reply: 'older', evidence: 'older.result',
}, [protectedHeading, {
  ...protectedSentence,
  priorStart: protectedSentence.start + removedPreamble.length,
  priorEnd: protectedSentence.end + removedPreamble.length,
}]);
sessionCase('export-revision-requirements', 'rebased-unit-retains-original-evidence', rebasedRevision);
sessionCase('export-revision-requirements', 'unmatched-protected-copy-is-not-exported', protectedRevision, {
  input: alter(protectedRevision.input, 'copy.intent', { text: q('A different demand.') }),
  expected: remove(protectedRevision.expected, 'intent'),
});
sessionCase('export-revision-requirements', 'revision-without-required-count-cannot-use-protected-artifact', protectedRevision, {
  input: alter(protectedRevision.input, 'result', { required_count: undefined }), expected: '',
});
function literalDocument(format, body, audience, number = 7) {
  const directive = 'Draft a ' + format + (audience ? ' to ' + audience : '');
  const heading = audience ? (format === 'letter' ? 'Dear ' + audience + ',\n\n' : 'To: ' + audience + '\n\n') : '';
  const text = heading + body;
  const context = sop(
    turnNumber(number), turnText(directive + ': ' + body), passage(body, directive, 'nlu.envelope.document'),
    '@directive syntax.clause form=imperative verb="Draft" complement=$noun',
    '@noun syntax.nominal head=' + q(format),
    audience && '@recipient syntax.nominal head=' + q(audience),
    audience && '@to syntax.relation from=$directive to=$recipient marker="to"',
    wire('goal', 'plan.document_goal', { request: '$turn', clause: '$directive', artifact: '$noun', format }),
    wire('content', 'plan.document_role', { goal: '$goal', role: 'content', value: q(body), evidence: '$passage' }),
    audience && wire('audience', 'plan.document_role', {
      goal: '$goal', role: 'audience', value: q(audience), evidence: '$to', target: '$recipient',
    }),
    wire('ready', 'plan.document_ready', { goal: '$goal', format, content_role: '$content', content: q(body),
      audience: audience === undefined ? undefined : q(audience) }),
    wire('step', 'plan.document_step', { ready: '$ready', layout: '$layout', passage: '$passage',
      content: q(body), audience: audience === undefined ? undefined : q(audience), audience_role: audience && '$audience' }),
    wire('layout', 'cnl.document_layout', { format, addressed: Boolean(audience), template: '$layout.template',
      address: audience ? (format === 'letter' ? 'salutation' : 'recipient') : undefined }),
    wire('layout.template', 'cnl.template', { scope: 'document_layout', status: 'literal',
      pattern: q(audience ? '{heading}{content}' : '{content}') }),
  );
  const evidence = sop(
    '@call tool.template_render source=$step template=$layout.template input=$step input=$layout.template',
    wire('result', 'tool.template_result', { invocation: '$call', value: q(text), required_count: audience ? 1 : undefined }),
    audience && wire('rendered.address', 'tool.template_unit', {
      result: '$result', field: 'audience', budget: 'structural', start: 0, end: heading.length, text: q(heading),
    }),
  );
  const proof = artifactProof(format, text, context, evidence, 'document_literal', 'document', { required: audience ? 1 : undefined, number });
  if (audience) proof.expected = sop(proof.expected, unitWire({
    id: 'structural', role: 'audience', predicate: 'address', budget: 'structural', argument: audience,
    text: heading, start: 0, end: heading.length, origin: 'rendered.address', originTurn: number,
  }));
  return proof;
}

for (const [format, body, audience] of [
  ['email', 'Please review the schedule.\n\nRegards, Ada', 'Ada Chen'],
  ['letter', 'The old timetable remains in force.\r\nKeep {name}.', 'Inez'],
  ['note', 'Return the brass key before dusk.'],
  ['message', 'The tram runs until 22:00. 🛤'],
  ['announcement', 'A new entrance opens tomorrow.\nUse the north stairs.'],
  ['post', '🌱 Spring planting starts Friday.'],
]) {
  const proof = literalDocument(format, body, audience);
  sessionCase('literal-document-artifact', format, proof);
  sessionCase('literal-document-artifact', format + '-rendered-body-mismatch', proof, {
    input: alter(proof.input, 'result', { value: q(body + ' Extra.') }), expected: '',
  });
  sessionCase('literal-document-artifact', format + '-source-passage-mismatch', proof, {
    context: alter(proof.context, 'passage', { text: q(body + ' Different source.') }), expected: '',
  });
  sessionCase('literal-document-artifact', format + '-foreign-format-layout', proof, {
    context: alter(proof.context, 'layout', { format: format === 'letter' ? 'note' : 'letter' }), expected: '',
  });
}

const addressedDocument = literalDocument('letter', 'The new meeting starts on time.', 'Aida');
for (const [name, id, fields] of [
  ['count-does-not-match-address-contract', 'result', { required_count: 2 }],
  ['audience-unit-is-not-structural', 'rendered.address', { budget: 'sentence' }],
  ['unit-field-is-not-audience', 'rendered.address', { field: 'body' }],
]) sessionCase('literal-document-address-evidence', name, addressedDocument, {
  input: alter(addressedDocument.input, id, fields), expected: '',
});
sessionCase('literal-document-address-evidence', 'duplicate-rendered-audience-is-ambiguous', addressedDocument, {
  input: sop(addressedDocument.input, '@extra tool.template_unit result=$result field=audience budget=structural start=0 end=12 text="Dear Aida,\\n\\n"'),
  expected: '',
});
sessionCase('literal-document-address-evidence', 'wrong-audience-role-value', addressedDocument, {
  context: alter(addressedDocument.context, 'audience', { value: q('Nour') }), expected: '',
});
sessionCase('literal-document-address-evidence', 'wrong-audience-role-goal', addressedDocument, {
  context: sop(alter(addressedDocument.context, 'audience', { goal: '$other.goal' }),
    '@other.goal plan.document_goal request=$turn clause=$directive artifact=$noun format=note'), expected: '',
});

const composedFixture = loadLegacyStageCase('session_export/document-compose/composed-artifact');
const composedDocument = { input: composedFixture.input, expected: composedFixture.expected, context: '' };
for (const [name, id, fields] of [
  ['composition-unit-refers-to-different-result', 'call.unit.2', { result: '$other.result' }],
  ['composition-unit-has-incorrect-budget', 'call.unit.2', { budget: 'structural' }],
  ['composition-object-crossed-after-realization', 'action', { object: q('the previous agenda') }],
  ['composition-layout-format-changed', 'document.request.letter.addressed', { format: 'note' }],
]) sessionCase('composed-document-unit-evidence', name, composedDocument, {
  input: sop(alter(composedDocument.input, id, fields),
    name === 'composition-unit-refers-to-different-result'
      && '@other.result tool.template_result invocation=$call value="A separate rendering."'), expected: '',
});
sessionCase('composed-document-unit-evidence', 'missing-structural-unit-keeps-only-intent', composedDocument, {
  input: remove(composedDocument.input, 'call.unit.1'), expected: remove(composedDocument.expected, 'address_unit'),
});
sessionCase('composed-document-unit-evidence', 'duplicate-object-unit-blocks-artifact', composedDocument, {
  input: sop(composedDocument.input, '@duplicate tool.template_unit result=$result field=object budget=sentence start=12 end=30 text="Another request."'),
  expected: '',
});

export { cases };
