import { lexicalSpans } from '../../src/nlu/lexical-spans.mjs';
import { attrFirst, formatSop, parseSop } from '../../src/core/sop.mjs';

const question = [
  '@what syntax.nominal head="What"',
  '@question syntax.clause form=interrogative verb="is" complement=$what subject=$referent',
  '@referent syntax.nominal head="mycelium"',
];
const unitCommand = [
  '@answer syntax.clause form=imperative verb="Answer"',
  '@relation syntax.relation from=$answer to=$form marker="in"',
  '@form syntax.nominal head="sentence" dependent="one"',
];

function semanticCase(id, text, syntax, expected = '') {
  const sop = syntax.join('\n');
  return {
    id: 'syntax_to_semantics/answer-obligation/' + id, family: 'answer-obligation', stage: 'syntax_to_semantics',
    input: ['@turn turn.input text=' + JSON.stringify(text), sop, formatSop(lexicalSpans('turn', text, sop))].join('\n'),
    expected,
    withoutDefaults: ['nominal.phrase.policy'],
  };
}

const prefix = 'What is mycelium? ';
export const answerObligationCases = [
  semanticCase('same-turn-exact-unit', prefix + 'Answer in one sentence.', [...question, ...unitCommand], [
    '@surface sem.surface_relation turn=$turn edge=$relation parser_owner=$answer surface_owner=$answer target=$form mode=written policy=$surface.answer',
    '@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$relation surface_relation=$surface kind=$answer.kind.sentence policy=$answer.policy',
    '@region tool.request_region_result turn=$turn owner=$answer status=verified start=0 end='
      + prefix.length + ' text=' + JSON.stringify(prefix),
  ].join('\n')),
  semanticCase('leading-command-cannot-split-empty-content', 'Answer in one sentence: What is mycelium?', [
    ...unitCommand, ...question,
  ]),
  semanticCase('leading-command-with-spaces-cannot-split-empty-content', '  Answer in one sentence: What is mycelium?', [
    ...unitCommand, ...question,
  ]),
  semanticCase('unrecognized-unit-is-not-a-format-proof', prefix + 'Answer in one chapter.', [
    ...question, ...unitCommand.slice(0, -1), '@form syntax.nominal head="chapter" dependent="one"',
  ], '@surface sem.surface_relation turn=$turn edge=$relation parser_owner=$answer surface_owner=$answer target=$form mode=written policy=$surface.answer'),
  semanticCase('negative-instruction-is-not-a-format-proof', prefix + 'Do not answer in one sentence.', [
    ...question, unitCommand[0].replace('Answer', 'answer') + ' auxiliary="Do" negation="not"', ...unitCommand.slice(1),
  ]),
];

// An independently authored handoff, carrying the original syntax and raw
// source coordinates exposed by a successful semantic boundary.
export function verifiedPrefixInput({ text, syntax, turn = 'turn', owner, nominal, relation, fragment = false, kind, projectedRoot, component = [], edgePath = [] }) {
  const grammar = syntax.join('\n');
  const spans = lexicalSpans(turn, text, grammar);
  const attr = (wire, slot) => attrFirst(wire, slot);
  const lexicalOwner = fragment ? nominal : owner;
  const boundary = spans.find(wire => attr(wire, 'source') === lexicalOwner && (
    fragment ? attr(wire, 'field') === 'dependent' && attr(wire, 'occurrence') === '1'
      : ['head', 'verb'].includes(attr(wire, 'field'))
  ));
  if (!boundary) throw new Error('Missing aligned presentation boundary: ' + text);
  const split = Number(attr(boundary, 'last_start'));
  const token = text.slice(split, Number(attr(boundary, 'end')));
  const tail = spans.filter(wire => wire === boundary || Number(attr(wire, 'start')) >= split)
    .sort((left, right) => Number(attr(left, 'start')) - Number(attr(right, 'start')));
  const refs = (key, items) => items.map(id => ' ' + key + '=$' + id).join('');
  const edge = relation && parseSop(grammar).find(wire => wire.id === relation);
  const parserOwner = edge && attr(edge, 'from');
  const marker = relation && tail.find(wire => attr(wire, 'source') === relation && attr(wire, 'field') === 'marker');
  const target = relation && tail.find(wire => attr(wire, 'source') === nominal);
  const surface = relation && '@surface sem.surface_relation turn=$' + turn + ' edge=$' + relation
    + ' parser_owner=$' + parserOwner + ' surface_owner=$' + owner + ' target=$' + nominal
    + ' owner_span=$' + boundary.id + ' marker_span=$' + marker.id + ' target_span=$' + target.id
    + ' policy=$surface.answer mode=' + (projectedRoot ? 'projected root=$' + projectedRoot
      + refs('path', [...component].sort()) + refs('edge_path', [...edgePath].sort()) : 'written');
  return [
    '@' + turn + ' turn.input text=' + JSON.stringify(text), grammar, formatSop(spans), surface,
    '@obligation sem.answer_obligation turn=$' + turn + ' owner=$' + owner + ' nominal=$' + nominal + ' boundary=$' + boundary.id
      + ' split=' + split + ' token=' + JSON.stringify(token) + (relation ? ' relation=$' + relation + ' surface_relation=$surface' : '')
      + ' kind=$answer.kind.' + kind + ' policy=$answer.policy' + refs('span', tail.map(wire => wire.id)),
    '@request tool.request_region turn=$' + turn + ' owner=$' + lexicalOwner + ' boundary=$' + boundary.id
      + ' split=' + split + ' boundary_token=' + JSON.stringify(token) + ' side=before policy=$answer.region.punctuation'
      + refs('tail', tail.map(wire => wire.id))
      + refs('input', [turn, boundary.id, lexicalOwner, 'answer.region.punctuation', ...tail.slice(1).map(wire => wire.id)]),
    '@receipt.request exec.receipt scope=syntax_to_semantics operation=tool.request_region activation=request writes=region',
    '@region tool.request_region_result query=$request turn=$' + turn + ' owner=$' + lexicalOwner + ' boundary=$' + boundary.id
      + ' status=verified start=0 end=' + split + ' text=' + JSON.stringify(text.slice(0, split)),
  ].filter(Boolean).join('\n');
}

const wrappedLookup = verifiedPrefixInput({
  text: prefix + 'Answer in one sentence.', syntax: [...question, ...unitCommand],
  owner: 'answer', nominal: 'form', relation: 'relation', kind: 'sentence',
});
const lookupSpans = lexicalSpans('turn', prefix + 'Answer in one sentence.', [...question, ...unitCommand].join('\n'));
const contentSpan = lookupSpans.find(wire => attrFirst(wire, 'source') === 'question').id;
const goal = '@goal plan.goal source=$question relation=description label="mycelium"';
const scope = '@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.sentence region=$region'
  + ' clause=$question content_span=$' + contentSpan + ' nominal=$form presentation_clause=$answer presentation_relation=$relation';
const nativeLookup = [
  wrappedLookup, scope, goal,
  '@surface.answer sem.surface_relation_policy action_class=$answer.verbs marker_class=$answer.markers allow_projection=true',
  '@methodA plan.method operation=lookup limit=3',
  '@step plan.step goal=$goal method=$methodA operation=lookup limit=3 relation=description label="mycelium"',
  '@source tool.result step=$step status=found relation=description label="mycelium" value="It is part of a fungus."',
].join('\n');

function boundaryCase(stage, id, input, expected) {
  return { id: stage + '/answer-obligation/' + id, stage, family: 'answer-obligation', input, expected };
}

answerObligationCases.push(
  boundaryCase('syntax_to_plan', 'verified-prefix-preserves-original-lookup', wrappedLookup, goal),
  boundaryCase('syntax_to_plan', 'changed-prefix-cannot-authorize-lookup',
    wrappedLookup.replace(/text="What is mycelium\? "$/u, 'text="What is a fungus? "'), ''),
  boundaryCase('effect_verification', 'exact-payload-verifies-one-sentence', nativeLookup,
    '@projection tool.answer_projection_result source=$source status=verified value="It is part of a fungus."'),
  boundaryCase('effect_verification', 'verification-refuses-to-cut-second-sentence',
    nativeLookup.replace('It is part of a fungus.', 'It is part of a fungus. It grows.'), '@projection tool.answer_projection_result source=$source status=mismatch'),
);

const verificationCall = '@check tool.verify_answer_projection source=$source profile=$answer.profile.lookup mode=exact unit=sentence count=1'
  + ' input=$source input=$answer.profile.lookup';
const checkedLookup = [
  nativeLookup, verificationCall,
  '@receipt.check exec.receipt scope=effect_verification operation=tool.verify_answer_projection activation=check writes=projection',
  '@projection tool.answer_projection_result invocation=$check source=$source status=verified value="It is part of a fungus."',
].join('\n');
answerObligationCases.push(
  boundaryCase('result_to_reply', 'verified-result-keeps-native-evidence',
    checkedLookup, '@render cnl.render input=$source input=$answer.render_value input=$projection'),
  boundaryCase('result_to_reply', 'verified-foreign-profile-cannot-select-success',
    checkedLookup.replaceAll('$answer.profile.lookup', '$answer.profile.arithmetic'),
    '@render cnl.render input=$turn input=$answer.render_unmet'),
);

answerObligationCases.push(boundaryCase('syntax_to_plan', 'mixed-property-with-conflicting-owner-witness-remains-unresolved',
  verifiedPrefixInput({
    text: 'What is the capital of France? Answer with one word.',
    syntax: [
      '@what syntax.nominal head="What"',
      '@content syntax.clause form=interrogative verb="is" subject=$capital complement=$what',
      '@capital syntax.nominal head="capital" dependent="the"',
      '@of syntax.relation from=$capital to=$mixed marker="of"',
      '@mixed syntax.nominal head="France? Answer"',
      '@with syntax.relation from=$mixed to=$unit marker="with"',
      '@unit syntax.nominal head="word" dependent="one"',
    ],
    owner: 'mixed', nominal: 'unit', relation: 'with', kind: 'word',
  }), ''));

const projectedCommand = unitCommand.map(line => line.startsWith('@relation') ? line.replace('from=$answer', 'from=$question') : line);
const projectedRelation = '@surface sem.surface_relation turn=$turn edge=$relation parser_owner=$question surface_owner=$answer target=$form'
  + ' mode=projected policy=$surface.answer root=$question path=$question path=$referent path=$what';
answerObligationCases.push(semanticCase('same-component-surface-owner', prefix + 'Answer in one sentence.',
  [...question, ...projectedCommand], [
    projectedRelation,
    '@obligation sem.answer_obligation owner=$answer nominal=$form relation=$relation surface_relation=$surface kind=$answer.kind.sentence',
    '@region tool.request_region_result turn=$turn owner=$answer status=verified start=0 end=' + prefix.length + ' text=' + JSON.stringify(prefix),
  ].join('\n')));
const customAction = projectedCommand.map(line => line.replace('verb="Answer"', 'verb="Present"'));
const custom = semanticCase('new-surface-verb-from-policy', prefix + 'Present in one sentence.',
  [...question, ...customAction], [
    projectedRelation,
    '@obligation sem.answer_obligation owner=$answer nominal=$form relation=$relation surface_relation=$surface kind=$answer.kind.sentence',
    '@region tool.request_region_result turn=$turn owner=$answer status=verified start=0 end=' + prefix.length + ' text=' + JSON.stringify(prefix),
  ].join('\n'));
custom.withoutDefaults.push('answer.verbs');
custom.input += '\n@answer.verbs graph.value_class member="present"';
answerObligationCases.push(custom, semanticCase('same-action-without-policy-is-open',
  prefix + 'Present in one sentence.', [...question, ...customAction]));

const fusedText = 'What is the capital of New Grove? Answer with one word.';
const fusedSyntax = [
  '@what syntax.nominal head="What"',
  '@content syntax.clause form=interrogative verb="is" subject=$capital complement=$what',
  '@capital syntax.nominal head="capital" dependent="the"',
  '@of syntax.relation from=$capital to=$mixed marker="of"',
  '@mixed syntax.nominal head="New Grove? Answer"',
  '@with syntax.relation from=$content to=$unit marker="with"',
  '@unit syntax.nominal head="word" dependent="one"',
];
const fusedHandoff = verifiedPrefixInput({
  text: fusedText, syntax: fusedSyntax, owner: 'mixed', nominal: 'unit', relation: 'with', kind: 'word',
  projectedRoot: 'content', component: ['content', 'capital', 'mixed', 'what'], edgePath: ['of'],
});
const fusedWires = parseSop(fusedHandoff);
const fusedRegion = fusedWires.find(wire => wire.id === 'request');
const ownedHead = attrFirst(fusedRegion, 'boundary');
const occurrenceStart = fusedText.indexOf('New Grove');
const occurrenceEnd = occurrenceStart + 'New Grove'.length;
const queryInputs = fusedRegion.attrs.input.map(token => 'input=' + token).join(' ');
const fusedPlanInput = [
  fusedHandoff,
  '@slice tool.project_surface_occurrence turn=$turn owner=$mixed span=$' + ownedHead + ' region_query=$request ' + queryInputs + ' input=$request',
  '@receipt.slice exec.receipt scope=syntax_to_semantics operation=tool.project_surface_occurrence activation=slice writes=occurrence',
  '@occurrence tool.surface_occurrence_result query=$slice turn=$turn owner=$mixed span=$' + ownedHead
    + ' region_query=$request status=verified start=' + occurrenceStart + ' end=' + occurrenceEnd + ' text="New Grove" gap="? "',
].join('\n');
const projectedCapital = '@goal plan.goal source=$content property_source=$of relation=capital label="New Grove" surface_occurrence=$occurrence';
answerObligationCases.push(
  boundaryCase('syntax_to_plan', 'fused-label-reuses-its-original-edge-and-slice', fusedPlanInput, projectedCapital),
  boundaryCase('syntax_to_plan', 'shorter-literal-substring-cannot-select-another-label',
    fusedPlanInput.replace('end=' + occurrenceEnd + ' text="New Grove" gap="? "',
      'end=' + (occurrenceStart + 3) + ' text="New" gap=" Grove? "'), ''),
  boundaryCase('syntax_to_plan', 'fused-label-without-its-owned-head-interval-stays-pending', fusedHandoff, ''),
);

const contentVerb = fusedWires.find(wire => wire.type === 'turn.lexical_span' && attrFirst(wire, 'source') === 'content').id;
const projectedResult = [
  fusedPlanInput, projectedCapital,
  '@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.word region=$region clause=$content content_span=$' + contentVerb
    + ' nominal=$unit presentation_relation=$with mixed=$mixed surface_relation=$surface',
  '@surface.answer sem.surface_relation_policy action_class=$answer.verbs marker_class=$answer.markers allow_projection=true',
  '@methodA plan.method operation=graph_lookup relation=capital predicate="urn:capital" subject_namespace="urn:entity:" limit=3',
  '@step plan.step goal=$goal method=$methodA operation=graph_lookup limit=3 relation=capital label="New Grove" predicate="urn:capital" subject_namespace="urn:entity:"',
  '@source tool.result step=$step status=found relation=capital label="New Grove" value="Larksfell"',
].join('\n');
answerObligationCases.push(
  boundaryCase('effect_verification', 'projected-label-result-uses-the-original-factual-profile', projectedResult,
    '@answer tool.answer_projection_result source=$source status=verified value="Larksfell"'),
  boundaryCase('result_to_reply', 'projected-label-value-keeps-its-native-result', [
    projectedResult,
    '@check tool.verify_answer_projection source=$source profile=$answer.profile.lookup mode=exact unit=word count=1 input=$source input=$answer.profile.lookup',
    '@receipt.check exec.receipt scope=effect_verification operation=tool.verify_answer_projection activation=check writes=projection',
    '@projection tool.answer_projection_result invocation=$check source=$source status=verified value="Larksfell"',
  ].join('\n'), '@render cnl.render input=$source input=$answer.render_value input=$projection'),
);

const unrelatedNominals = Array.from({ length: 84 }, (_, i) =>
  '@unrelated.' + i + ' syntax.nominal head="Entry ' + i + '"');
answerObligationCases.push(boundaryCase('syntax_to_plan', 'dense-document-nominals-have-no-lookup-demand', [
  '@clause syntax.clause form=declarative verb="contains"', ...unrelatedNominals,
].join('\n'), ''));
