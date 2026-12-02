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

const mention = (form, nominal, role, token) => '@mention sem.mention form=$sem.forms.' + form
  + ' nominal=$' + nominal + ' span=$span role=' + role + ' token=' + JSON.stringify(token);
const candidate = '@candidate sem.reference_candidate mention=$mention span=$span focus=$focus entity="Portugal" origin=previous_description';
const reference = (governor, binding) => '@ref sem.reference candidate=$candidate mention=$mention governor=$'
  + governor + ' binding=' + binding + ' focus=$focus entity="Portugal"';
const observation = (status, links = '') => '@state sem.resolution_state mention=$mention status=' + status + links;
const bound = observation('bound', ' candidate=$candidate reference=$ref');

function fixtures(name, input, expected, point = stage) {
  const family = 'semantic-reference';
  const vocabulary = point === 'syntax_to_plan' ? [
    '@sem.forms.1 sem.reference_form field=head role=referent resolution=description_focus token="it" token="It"',
    '@sem.forms.4 sem.reference_form field=dependent role=possessor resolution=description_focus token="its" token="Its"',
  ] : [];
  semanticReferenceCases.push({
    id: [point, family, name].join('/'), stage: point, family,
    input: [...input, ...vocabulary].join('\n'), expected: expected.join('\n'),
  });
}

function possessiveInput(text = 'What is its capital?', token = 'its', currentFocus = focus) {
  return [...surface(text, 'property', 'dependent', token, 2), context, currentFocus, inquiry, question,
    '@property syntax.nominal dependent=' + JSON.stringify(token) + ' head="capital"'];
}

const possessive = mention(4, 'property', 'possessor', 'its');
const propRef = reference('ask', 'possessive_role');
const object = mention(1, 'pronoun', 'referent', 'it');
const objRef = reference('of', 'prepositional_object');
const ofInput = [...surface('What is the capital of it?', 'pronoun', 'head', 'it', 5), context, focus, inquiry, question, edge,
  '@property syntax.nominal head="capital" dependent="the"', '@pronoun syntax.nominal head="it"'];

fixtures('possessive-role-persists', possessiveInput(), [possessive, candidate, propRef, bound]);
fixtures('explicit-prepositional-object', ofInput, [object, candidate, objRef, bound]);
fixtures('expletive-candidate-is-not-a-link', [
  ...surface('It is cold.', 'pronoun', 'head', 'It', 0), context, focus,
  '@clause syntax.clause form=declarative verb="is" modifier="cold" subject=$pronoun', '@pronoun syntax.nominal head="It"',
], [mention(1, 'pronoun', 'referent', 'It'), candidate, observation('candidate_only', ' candidate=$candidate')]);
fixtures('stale-focus-is-not-a-candidate', possessiveInput(undefined, undefined, focus.replace('turn=3', 'turn=2')),
  [possessive, observation('no_candidate')]);
fixtures('missing-result-provenance-is-not-a-candidate',
  possessiveInput(undefined, undefined, focus.replace(' result_id="verified"', '')),
  [possessive, observation('no_candidate')]);
fixtures('prior-property-can-have-several-salient-referents', possessiveInput(undefined, undefined,
  '@focus session.focus kind=property relation=capital attribute="capital" entity="Portugal" turn=3 result_id="verified"'),
[possessive, observation('no_candidate')]);
fixtures('two-previous-topics-preserve-both-candidates', [...possessiveInput(), focus.replace('@focus', '@competing').replace('Portugal', 'Spain')],
  [possessive, candidate, candidate.replace('@candidate', '@other').replace('=$focus', '=$competing').replace('Portugal', 'Spain'),
    observation('ambiguous')]);
fixtures('three-topics-produce-one-ambiguity-observation', [
  ...possessiveInput(), focus.replace('@focus', '@second').replace('Portugal', 'Peru'),
  focus.replace('@focus', '@third').replace('Portugal', 'Japan'),
], [
  possessive, candidate,
  candidate.replace('@candidate', '@peru').replace('=$focus', '=$second').replace('Portugal', 'Peru'),
  candidate.replace('@candidate', '@japan').replace('=$focus', '=$third').replace('Portugal', 'Japan'),
  observation('ambiguous'),
]);
fixtures('quoted-mention-stays-unbound', possessiveInput('“What is its capital?”'), [possessive, observation('no_candidate')]);
fixtures('plural-possessive-unassessed', possessiveInput('What is their capital?', 'their'),
  [mention(5, 'property', 'possessor', 'their'), observation('unassessed')]);
fixtures('deictic-cannot-be-resolved-by-position', possessiveInput('What is this capital?', 'this'),
  [mention(6, 'property', 'deictic', 'this'), observation('unassessed')]);
fixtures('no-span-no-claim', possessiveInput().filter(line => !line.startsWith('@span ')), []);
fixtures('upper-case-name-is-not-a-pronoun', [
  ...surface('What is the capital of US?', 'pronoun', 'head', 'US', 5), context, focus, inquiry, question, edge,
  '@property syntax.nominal head="capital" dependent="the"', '@pronoun syntax.nominal head="US"',
], []);

const goal = '@goal plan.goal source=$ask context=$focus property_nominal=$property property_source=$ref relation=capital label="Portugal"';
fixtures('resolved-possessor-fills-only-owner', [...possessiveInput(), possessive, candidate, propRef], [goal], 'syntax_to_plan');
fixtures('resolved-of-target-fills-only-owner', [...ofInput, object, candidate, objRef], [goal], 'syntax_to_plan');
fixtures('candidate-alone-cannot-authorize-lookup', [...possessiveInput(), possessive, candidate], [], 'syntax_to_plan');
fixtures('extra-adjunct-is-not-discarded', [...possessiveInput('What is its capital in winter?'), possessive, candidate, propRef,
  '@winter syntax.nominal head="winter"', '@scope syntax.relation from=$ask to=$winter marker="in"'], [], 'syntax_to_plan');
fixtures('non-property-use-has-no-plan', [
  ...surface('Its coat is red.', 'property', 'dependent', 'Its', 0), context, focus,
  '@ask syntax.clause form=declarative verb="is" modifier="red" subject=$property',
  '@property syntax.nominal head="coat" dependent="Its"',
  mention(4, 'property', 'possessor', 'Its'), candidate, propRef,
], [], 'syntax_to_plan');
