export const semanticReferenceCases = [];

const stage = 'syntax_to_semantics';
const focus = '@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"';
const context = '@turn.context turn.context number=4';
const inquiry = '@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question';
const question = '@question syntax.nominal head="What"';
const edge = '@of syntax.relation from=$property to=$pronoun marker="of"';

function surface(text, source, field, token, index) {
  const start = text.lastIndexOf(token);
  return [
    '@turn turn.input text=' + JSON.stringify(text),
    '@span turn.lexical_span turn=$turn source=$' + source + ' field=' + field + ' occurrence=1 first=' + index
      + ' last=' + index + ' start=' + start + ' end=' + (start + token.length) + ' text=' + JSON.stringify(token),
  ];
}

const mention = (form, nominal, role, token) => '@mention sem.mention turn=$turn form=$sem.forms.' + form
  + ' nominal=$' + nominal + ' span=$span role=' + role + ' token=' + JSON.stringify(token);
const candidate = '@candidate sem.reference_candidate turn=$turn mention=$mention span=$span evidence=$focus entity="Portugal" origin=previous_description';
const site = (governor, binding) => '@site sem.reference_site turn=$turn mention=$mention governor=$'
  + governor + ' binding=' + binding;
const reference = (governor, binding) => '@ref sem.reference turn=$turn context=$turn.context candidate=$candidate site=$site mention=$mention governor=$'
  + governor + ' binding=' + binding + ' focus=$focus entity="Portugal"';
const observation = (status, links = '') => '@state sem.resolution_state turn=$turn mention=$mention status=' + status + links;
const bound = observation('bound', ' candidate=$candidate reference=$ref');

function fixtures(name, input, expected, point = stage) {
  const family = 'semantic-reference';
  const vocabulary = point === 'syntax_to_plan' ? [
    '@sem.forms.1 sem.reference_form field=head role=referent resolution=description_focus token="it" token="It"',
    '@sem.forms.4 sem.reference_form field=dependent role=possessor resolution=description_focus token="its" token="Its"',
  ] : [];
  const hasReference = point === 'syntax_to_plan' && input.some(line => line.startsWith('@ref sem.reference '));
  const resolution = hasReference ? [
    '@basis sem.candidate_set turn=$turn mention=$mention span=$span candidate=$candidate',
    '@state sem.resolution_state turn=$turn mention=$mention basis=$basis status=bound candidate=$candidate reference=$ref',
  ] : [];
  semanticReferenceCases.push({
    id: [point, family, name].join('/'), stage: point, family,
    input: [...input, ...vocabulary, ...resolution].join('\n'), expected: expected.join('\n'),
  });
}

function possessiveInput(text = 'What is its capital?', token = 'its', currentFocus = focus) {
  return [...surface(text, 'property', 'dependent', token, 2), context, currentFocus, inquiry, question,
    '@property syntax.nominal dependent=' + JSON.stringify(token) + ' head="capital"'];
}

const possessive = mention(4, 'property', 'possessor', 'its');
const propSite = site('ask', 'possessive_role');
const objSite = site('of', 'prepositional_object');
const propRef = reference('ask', 'possessive_role');
const object = mention(1, 'pronoun', 'referent', 'it');
const objRef = reference('of', 'prepositional_object');
const ofInput = [...surface('What is the capital of it?', 'pronoun', 'head', 'it', 5), context, focus, inquiry, question, edge,
  '@property syntax.nominal head="capital" dependent="the"', '@pronoun syntax.nominal head="it"'];

fixtures('possessive-role-persists', possessiveInput(), [possessive, propSite, candidate, propRef, bound]);
fixtures('explicit-prepositional-object', ofInput, [object, objSite, candidate, objRef, bound]);
fixtures('expletive-candidate-is-not-a-link', [
  ...surface('It is cold.', 'pronoun', 'head', 'It', 0), context, focus,
  '@clause syntax.clause form=declarative verb="is" modifier="cold" subject=$pronoun', '@pronoun syntax.nominal head="It"',
], [mention(1, 'pronoun', 'referent', 'It'), candidate, observation('candidate_only', ' candidate=$candidate')]);
fixtures('stale-focus-is-not-a-candidate', possessiveInput(undefined, undefined, focus.replace('turn=3', 'turn=2')),
  [possessive, propSite, observation('no_candidate')]);
fixtures('missing-result-provenance-is-not-a-candidate',
  possessiveInput(undefined, undefined, focus.replace(' result_id="verified"', '')),
  [possessive, propSite, observation('no_candidate')]);
fixtures('prior-property-can-have-several-salient-referents', possessiveInput(undefined, undefined,
  '@focus session.focus kind=property relation=capital attribute="capital" entity="Portugal" turn=3 result_id="verified"'),
[possessive, propSite, observation('no_candidate')]);
fixtures('two-previous-topics-preserve-both-candidates', [...possessiveInput(), focus.replace('@focus', '@competing').replace('Portugal', 'Spain')],
  [possessive, propSite, candidate, candidate.replace('@candidate', '@other').replace('=$focus', '=$competing').replace('Portugal', 'Spain'),
    observation('ambiguous')]);
fixtures('three-topics-produce-one-ambiguity-observation', [
  ...possessiveInput(), focus.replace('@focus', '@second').replace('Portugal', 'Peru'),
  focus.replace('@focus', '@third').replace('Portugal', 'Japan'),
], [
  possessive, propSite, candidate,
  candidate.replace('@candidate', '@peru').replace('=$focus', '=$second').replace('Portugal', 'Peru'),
  candidate.replace('@candidate', '@japan').replace('=$focus', '=$third').replace('Portugal', 'Japan'),
  observation('ambiguous'),
]);
fixtures('quoted-mention-stays-unbound', possessiveInput('“What is its capital?”'), [possessive, propSite, observation('no_candidate')]);
fixtures('plural-possessive-unassessed', possessiveInput('What is their capital?', 'their'),
  [mention(5, 'property', 'possessor', 'their'), propSite, observation('unassessed')]);
fixtures('deictic-cannot-be-resolved-by-position', possessiveInput('What is this capital?', 'this'),
  [mention(6, 'property', 'deictic', 'this'), observation('unassessed')]);
fixtures('no-span-no-claim', possessiveInput().filter(line => !line.startsWith('@span ')), []);
fixtures('upper-case-name-is-not-a-pronoun', [
  ...surface('What is the capital of US?', 'pronoun', 'head', 'US', 5), context, focus, inquiry, question, edge,
  '@property syntax.nominal head="capital" dependent="the"', '@pronoun syntax.nominal head="US"',
], []);

const goal = '@goal plan.goal source=$ask context=$focus property_nominal=$property property_source=$ref relation=capital label="Portugal"';
fixtures('resolved-possessor-fills-only-owner', [...possessiveInput(), possessive, propSite, candidate, propRef], [goal], 'syntax_to_plan');
fixtures('resolved-of-target-fills-only-owner', [...ofInput, object, objSite, candidate, objRef], [goal], 'syntax_to_plan');
fixtures('site-for-another-mention-cannot-authorize-lookup', [
  ...possessiveInput(), possessive, possessive.replace('@mention ', '@another '), candidate, propRef,
  propSite.replace('mention=$mention', 'mention=$another'),
], [], 'syntax_to_plan');
fixtures('site-for-another-governor-cannot-authorize-lookup', [
  ...ofInput, object, candidate, objRef, site('ask', 'prepositional_object'),
], [], 'syntax_to_plan');
fixtures('site-for-another-binding-cannot-authorize-lookup', [
  ...possessiveInput(), possessive, candidate, propRef, site('ask', 'prepositional_object'),
], [], 'syntax_to_plan');
fixtures('candidate-alone-cannot-authorize-lookup', [...possessiveInput(), possessive, candidate], [], 'syntax_to_plan');
fixtures('extra-adjunct-is-not-discarded', [...possessiveInput('What is its capital in winter?'), possessive, propSite, candidate, propRef,
  '@winter syntax.nominal head="winter"', '@scope syntax.relation from=$ask to=$winter marker="in"'], [], 'syntax_to_plan');
fixtures('non-property-use-has-no-plan', [
  ...surface('Its coat is red.', 'property', 'dependent', 'Its', 0), context, focus,
  '@ask syntax.clause form=declarative verb="is" modifier="red" subject=$property',
  '@property syntax.nominal head="coat" dependent="Its"',
  mention(4, 'property', 'possessor', 'Its'), propSite, candidate, propRef,
], [], 'syntax_to_plan');

const crate = '@z.antecedent syntax.nominal head="crate" dependent="The"';
const cabinet = '@a.cabinet syntax.nominal head="cabinet" dependent="the"';
const priorClause = '@prior syntax.clause form=declarative verb="stood" subject=$z.antecedent';
const currentClause = '@ask syntax.clause form=declarative verb="was" subject=$property modifier="loose"';
const lid = '@property syntax.nominal head="lid" dependent="Its"';
const its = mention(4, 'property', 'possessor', 'Its');
const thatCandidate = (id, span, entity) => '@' + id
  + ' sem.reference_candidate turn=$turn mention=$mention span=$span origin=prior_mention'
  + ' antecedent_span=$' + span + ' entity=' + JSON.stringify(entity);
const crateCandidate = thatCandidate('local', 'first.head', 'The crate');

function headSpan(id, noun, ordinal, text, head, from = 0) {
  const start = text.indexOf(head, from);
  return '@' + id + ' turn.lexical_span turn=$turn source=$' + noun + ' field=head occurrence=1 first=' + ordinal
    + ' last=' + ordinal + ' start=' + start + ' end=' + (start + head.length) + ' text=' + JSON.stringify(head);
}

function sameTurn(text, ordinal, nouns, clauses, extra = [], token = 'Its') {
  return [...surface(text, 'property', 'dependent', token, ordinal), context, ...nouns, ...clauses, ...extra];
}

const simple = 'The crate stood outside. Its lid was loose.';
fixtures('earlier-head-is-a-candidate-without-commitment',
  sameTurn(simple, 4, [crate, lid], [priorClause, currentClause], [headSpan('first.head', 'z.antecedent', 1, simple, 'crate')]),
  [its, propSite, crateCandidate, observation('candidate_only', ' candidate=$local')]);

const multiple = 'The crate stood near the cabinet. Its lid was loose.';
fixtures('all-earlier-governed-participants-remain-candidates',
  sameTurn(multiple, 6, [crate, cabinet, lid], [priorClause, currentClause], [
    headSpan('first.head', 'z.antecedent', 1, multiple, 'crate'),
    headSpan('cabinet.head', 'a.cabinet', 5, multiple, 'cabinet'),
    '@near syntax.relation from=$prior to=$a.cabinet marker="near"',
  ]),
  [its, propSite, crateCandidate, thatCandidate('nearby', 'cabinet.head', 'the cabinet'),
    observation('ambiguous')]);

const later = 'Its lid was loose. The crate stood outside.';
fixtures('a-later-mention-does-not-become-a-preceding-candidate',
  sameTurn(later, 0, [crate, lid], [priorClause, currentClause], [headSpan('first.head', 'z.antecedent', 5, later, 'crate')]),
  [its, propSite, observation('no_candidate')]);

const repeated = 'Near the crate, the crate stood outside. Its lid was loose.';
fixtures('duplicate-labels-keep-distinct-aligned-mentions',
  sameTurn(repeated, 7, [crate.replace('The', 'the'), cabinet.replace('head="cabinet"', 'head="crate"'), lid], [priorClause, currentClause], [
    headSpan('first.head', 'z.antecedent', 4, repeated, 'crate', 14),
    headSpan('second.head', 'a.cabinet', 2, repeated, 'crate'),
    '@near syntax.relation from=$prior to=$a.cabinet marker="near"',
  ]),
  [its, propSite, crateCandidate.replace('The crate', 'the crate'),
    thatCandidate('nearby', 'second.head', 'the crate'),
    observation('ambiguous')]);

const copula = 'The crate was a container. Its lid was loose.';
fixtures('a-copular-predicate-is-not-a-participant',
  sameTurn(copula, 5,
    [crate, lid, '@predicate syntax.nominal head="container" dependent="a"'],
    ['@prior syntax.clause form=declarative verb="was" subject=$z.antecedent complement=$predicate', currentClause], [
      headSpan('first.head', 'z.antecedent', 1, copula, 'crate'),
      headSpan('predicate.head', 'predicate', 4, copula, 'container'),
    ]),
  [its, propSite, crateCandidate, observation('candidate_only', ' candidate=$local')]);

for (const [id, text, verb, relation] of [
  ['quoted', '“The crate stood outside.” Its lid was loose.', 'stood', ''],
  ['reported', 'The crate said so. Its lid was loose.', 'said', ''],
  ['embedded', 'If the crate stood outside, its lid was loose.', 'stood', '@condition syntax.relation from=$ask to=$prior marker="If"'],
]) {
  const token = id === 'embedded' ? 'its' : 'Its';
  const ordinal = id === 'embedded' ? 5 : 4;
  fixtures(id + '-context-does-not-propose-an-antecedent',
    sameTurn(text, ordinal, [crate, lid.replace('Its', token)], [priorClause.replace('stood', verb), currentClause],
      [headSpan('first.head', 'z.antecedent', id === 'embedded' ? 2 : 1, text, 'crate'), relation].filter(Boolean), token),
    [mention(4, 'property', 'possessor', token), propSite, observation('no_candidate')]);
}

const conflict = 'The crate lost its lid.';
fixtures('prior-mention-competes-with-previous-turn-topic',
  sameTurn(conflict, 3, [crate, lid.replace('Its', 'its')], [
    '@prior syntax.clause form=declarative verb="lost" subject=$z.antecedent complement=$property',
  ], [headSpan('first.head', 'z.antecedent', 1, conflict, 'crate'), focus], 'its'),
  [possessive, site('prior', 'possessive_role'), candidate, crateCandidate, observation('ambiguous')]);
semanticReferenceCases.at(-1).absent = {
  candidate: ['antecedent_span'],
  state: ['reference'],
};

const quantifier = 'Everyone moved. Its lid was loose.';
fixtures('closed-class-quantifier-is-not-a-lexical-participant',
  sameTurn(quantifier, 2, ['@z.antecedent syntax.nominal head="Everyone"', lid],
    [priorClause.replace('stood', 'moved'), currentClause],
    [headSpan('first.head', 'z.antecedent', 0, quantifier, 'Everyone')]),
  [its, propSite, observation('no_candidate')]);

const bareName = 'Magnolia moved. Its lid was loose.';
fixtures('bare-lexical-participant-is-not-a-verified-identity',
  sameTurn(bareName, 2, ['@z.antecedent syntax.nominal head="Magnolia"', lid],
    [priorClause.replace('stood', 'moved'), currentClause],
    [headSpan('first.head', 'z.antecedent', 0, bareName, 'Magnolia')]),
  [its, propSite, thatCandidate('local', 'first.head', 'Magnolia'),
    observation('candidate_only', ' candidate=$local')]);

const objectRolled = 'The object rolled. Its label was loose.';
fixtures('a-common-noun-is-eligible-in-an-actual-participant-role',
  sameTurn(objectRolled, 3, [crate.replace('crate', 'object'), lid.replace('lid', 'label')],
    [priorClause.replace('stood', 'rolled'), currentClause],
    [headSpan('first.head', 'z.antecedent', 1, objectRolled, 'object')]),
  [its, propSite, crateCandidate.replace('The crate', 'The object'), observation('candidate_only', ' candidate=$local')]);
