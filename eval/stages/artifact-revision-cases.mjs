const family = 'artifact-revision';
const semantics = 'syntax_to_semantics';
const planning = 'syntax_to_plan';
const reply = 'result_to_reply';
const quote = JSON.stringify;
const circuit = (...items) => items.flat(Infinity).join('\n');

function test(stage, name, input, expected) {
  return { id: [stage, family, name].join('/'), stage, family, input: circuit(input), expected: circuit(expected) };
}

const context = '@context turn.context number=5';
const prior = '@story session.artifact kind=story turn=4 reply_id="delivered" evidence_id="verified" text="Rain fell. The nest stayed dry."';
const competing = prior.replace('@story', '@description').replace('kind=story', 'kind=description');
const clause = (operation = 'Shorten') => '@directive syntax.clause form=imperative verb=' + quote(operation) + ' complement=$object';

function input(text, head, { dependent = [], span = true, syntax = clause() } = {}) {
  const start = text.indexOf(head);
  const index = text.slice(0, start).trim().split(/\s+/u).length;
  return [
    '@turn turn.input text=' + quote(text),
    syntax,
    '@object syntax.nominal head=' + quote(head) + dependent.map((word) => ' dependent=' + quote(word)).join(''),
    ...(span ? ['@head turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=' + index
      + ' last=' + index + ' start=' + start + ' end=' + (start + head.length) + ' text=' + quote(head)] : []),
    context,
  ];
}

const pronoun = input('Shorten it.', 'it');
const named = input('Shorten the last story.', 'story', { dependent: ['the', 'last'] });
const mention = '@m sem.mention turn=$turn nominal=$object span=$head form=$sem.forms.1 role=referent token="it"';
const target = '@target sem.artifact_target span=$head';
const candidate = '@candidate sem.artifact_candidate turn=$turn context=$context target=$target artifact=$story';
const other = '@other sem.artifact_candidate turn=$turn context=$context target=$target artifact=$description';
const reference = '@reference sem.artifact_reference turn=$turn context=$context target=$target candidate=$candidate artifact=$story';

const form = '@revision-form sem.artifact_revision_form verb="shorten" operation=shorten';
const request = '@request sem.artifact_request turn=$turn source=$directive object=$object form=$revision-form operation=shorten';
const selectorEvidence = ['@sem.forms.1 sem.reference_form field=head role=referent resolution=description_focus token="it"', mention];
const alreadySelected = [pronoun, selectorEvidence, prior, form, request, target + ' match=any selector=$m request=$request', candidate, reference].flat();
const goal = (mode, limit) =>
  '@goal plan.extract_goal source=$directive passage=$story reference=$reference strict_reduction=true mode=' + mode + ' limit=' + limit;
const outcome = (status) => '@outcome plan.artifact_revision_outcome target=$target status=' + status;
const format = '@count syntax.nominal head="sentence" dependent="one"';
const relation = '@limit syntax.relation from=$directive to=$count marker="to"';

export const artifactRevisionCases = [
  test(semantics, 'binds-aligned-pronoun-to-immediately-prior-artifact', [...pronoun, prior],
    [mention, target + ' match=any selector=$m', candidate, reference]),
  test(semantics, 'comparative-uses-revision-lexicon', [
    ...input('Make it larger.', 'it', { syntax: clause('Make') + ' modifier="larger"' }), prior,
  ], [mention, target + ' match=any selector=$m', candidate, reference]),
  test(semantics, 'unknown-comparative-does-not-select-artifact', [
    ...input('Make it red.', 'it', { syntax: clause('Make') + ' modifier="red"' }), prior,
  ], [mention, '@status sem.resolution_state turn=$turn mention=$m status=no_candidate']),
  test(semantics, 'generic-pronoun-abstains-with-two-artifacts', [...pronoun, prior, competing],
    [mention, target + ' match=any selector=$m', candidate, other]),
  test(semantics, 'definite-kind-disambiguates', [...named, prior, competing],
    [target + ' match=exact kind=story', candidate, reference]),
  test(semantics, 'kind-mismatch-cannot-resolve', [...named, competing], [target + ' match=exact kind=story']),
  ...['email', 'letter', 'announcement', 'note'].map(kind => test(semantics, 'carried-kind-' + kind,
    [...input('Shorten the ' + kind + '.', kind, { dependent: ['the'] }), prior.replace('kind=story', 'kind=' + kind), competing],
    [target + ' match=exact kind=' + kind, candidate, reference])),
  test(semantics, 'generic-noun-retains-competing-kinds',
    [...input('Shorten the reply.', 'reply', { dependent: ['the'] }), prior, competing],
    [target + ' match=any kind=reply', candidate, other]),
  test(semantics, 'quoted-carried-kind-is-inert',
    [...input('“Shorten the email.”', 'email', { dependent: ['the'] }), prior.replace('kind=story', 'kind=email')], []),
  test(semantics, 'ambiguous-name-policy-cannot-select',
    [...input('Shorten the story.', 'story', { dependent: ['the'] }), prior,
      '@conflict sem.artifact_name name=story match=any'], []),
  test(semantics, 'duplicate-carried-kind-keeps-both-candidates',
    [...input('Shorten the email.', 'email', { dependent: ['the'] }),
      prior.replace('kind=story', 'kind=email'), competing.replace('kind=description', 'kind=email')],
    [target + ' match=exact kind=email', candidate, other]),
  test(semantics, 'unknown-noun-cannot-name-an-artifact',
    [...input('Shorten the meeting.', 'meeting', { dependent: ['the'] }), prior], []),
  test(semantics, 'stale-artifact-cannot-resolve', [...pronoun, prior.replace('turn=4', 'turn=3')],
    [mention, target + ' match=any selector=$m']),
  test(semantics, 'competing-numbered-contexts-cannot-license-commitment',
    [...pronoun, prior, '@other_context turn.context number=5'], [mention, target + ' match=any selector=$m']),
  test(semantics, 'multiple-input-turns-cannot-license-commitment',
    [...pronoun, prior, '@foreign turn.input text="Shorten it."'], []),
  test(semantics, 'blank-provenance-cannot-resolve', [...pronoun, prior.replace('evidence_id="verified"', 'evidence_id=""')],
    [mention, target + ' match=any selector=$m']),
  test(semantics, 'missing-lexical-evidence-prevents-target', [...input('Shorten it.', 'it', { span: false }), prior], []),
  test(semantics, 'quotation-cannot-resolve', [...input('“Shorten it.”', 'it'), prior],
    [mention, '@status sem.resolution_state turn=$turn mention=$m status=no_candidate']),
  test(semantics, 'unrecognized-target-qualifier', [
    ...input('Shorten the old story.', 'story', { dependent: ['the', 'old'] }), prior,
  ], []),
  test(semantics, 'unresolved-story-topic-cannot-select-by-kind-alone', [
    ...input('Shorten the story about the railway.', 'story', { dependent: ['the'] }), prior,
    '@topic syntax.nominal head="railway" dependent="the"',
    '@about syntax.relation from=$object to=$topic marker="about"',
  ], []),
  test(planning, 'selected-artifact-supplies-default-passage', alreadySelected, [goal('max', 1)]),
  {
    ...test(planning, 'uses-declared-default', [
      ...alreadySelected, '@custom.policy plan.artifact_revision_policy default_limit=2',
    ], [goal('max', 2)]),
    withoutDefaults: ['revision.policy'],
  },
  test(planning, 'sentence-count-is-retained', [...alreadySelected, format, relation], [goal('exact', 1)]),
  test(planning, 'wrong-form-operation-blocks-default-revision', alreadySelected.map((wire) =>
    wire === form ? form.replace('operation=shorten', 'operation=expand') : wire),
  [outcome('artifact_constraint_unsupported')]),
  test(planning, 'wrong-form-verb-blocks-explicit-count', [
    ...alreadySelected.map((wire) => wire === form ? form.replace('verb="shorten"', 'verb="summarize"') : wire),
    format, relation,
  ], [outcome('artifact_constraint_unsupported')]),
  test(planning, 'wrong-form-modifier-blocks-explicit-count', [
    ...alreadySelected.map((wire) => wire === clause() ? clause('Make') + ' modifier="shorter"'
      : wire === form ? form.replace('verb="shorten"', 'verb="make" modifier="briefer"') : wire),
    format, relation,
  ], [outcome('artifact_constraint_unsupported')]),
  test(planning, 'matching-comparative-form-allows-explicit-count', [
    ...alreadySelected.map((wire) => wire === clause() ? clause('Make') + ' modifier="Shorter"'
      : wire === form ? form.replace('verb="shorten"', 'verb="make" modifier="shorter"') : wire),
    format, relation,
  ], [goal('exact', 1)]),
  test(planning, 'form-cannot-license-an-ungoverned-object', alreadySelected.map((wire) =>
    wire === clause() ? clause().replace(' complement=$object', '') : wire),
  [outcome('artifact_constraint_unsupported')]),
  ...[
    ['cross-turn-target-span', wire => wire.replace('turn.lexical_span turn=$turn', 'turn.lexical_span turn=$foreign'), '@foreign turn.input text="Shorten it."'],
    ['crossed-selector-span', wire => wire === mention ? wire.replace('span=$head', 'span=$other_head') : wire,
      pronoun.find(wire => wire.startsWith('@head ')).replace('@head ', '@other_head ')],
    ['candidate-crosses-numbered-context', wire => wire === candidate ? wire.replace('context=$context', 'context=$other_context') : wire,
      '@other_context turn.context number=5'],
    ['reference-crosses-numbered-context', wire => wire === reference ? wire.replace('context=$context', 'context=$other_context') : wire,
      '@other_context turn.context number=5'],
    ['candidate-crosses-current-turn', wire => wire === candidate ? wire.replace('turn=$turn', 'turn=$foreign') : wire,
      '@foreign turn.input text="Shorten it."'],
    ['reference-crosses-current-turn', wire => wire === reference ? wire.replace('turn=$turn', 'turn=$foreign') : wire,
      '@foreign turn.input text="Shorten it."'],
    ['well-typed-context-no-longer-adjacent', wire => wire === context ? wire.replace('number=5', 'number=6') : wire],
    ['selected-artifact-disagrees-with-candidate', wire => wire === reference ? wire.replace('artifact=$story', 'artifact=$description') : wire, competing],
    ['selected-artifact-is-stale', wire => wire === prior ? wire.replace('turn=4', 'turn=3') : wire],
    ['another-candidate-for-selected-target', wire => wire, competing, other],
    ['named-selector-cannot-authorize-pronoun', wire => wire.replace('selector=$m', 'selector=$names'), '@names sem.artifact_name name=reply match=any'],
  ].map(([name, mutate, ...extra]) => test(planning, name, [...alreadySelected.map(mutate), ...extra], [])),
  test(planning, 'extra-obligation-blocks-extraction', [
    ...alreadySelected, format, relation, '@otherRelation syntax.relation from=$directive to=$extra marker="with"',
    '@extra syntax.nominal head="rhymes"',
  ], [outcome('artifact_constraint_unsupported')]),
  test(planning, 'missing-target-asks-for-text', [pronoun, selectorEvidence, form, request, target + ' match=any selector=$m request=$request'], [outcome('artifact_missing')]),
  test(planning, 'ambiguity-blocks-extraction', [pronoun, selectorEvidence, form, request, target + ' match=any selector=$m request=$request', prior, competing, candidate, other],
    [outcome('artifact_ambiguous')]),
  test(planning, 'expansion-is-recognized-without-extraction',
    alreadySelected.map((wire) => wire.replace('verb="Shorten"', 'verb="Expand"').replace('verb="shorten"', 'verb="expand"').replace('operation=shorten', 'operation=expand')),
    [outcome('artifact_expand_unsupported')]),
  test(reply, 'technical-limits-use-artifact-diagnostic',
    [alreadySelected, outcome('artifact_constraint_unsupported')],
    ['@render cnl.render input=$outcome input=$artifact_revision.constraint']),
];
