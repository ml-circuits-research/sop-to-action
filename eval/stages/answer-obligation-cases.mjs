import { lexicalSpans } from '../../src/nlu/lexical-spans.mjs';
import { attrFirst, formatSop } from '../../src/core/sop.mjs';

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
    '@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$relation kind=$answer.kind.sentence policy=$answer.policy',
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
  ]),
  semanticCase('negative-instruction-is-not-a-format-proof', prefix + 'Do not answer in one sentence.', [
    ...question, unitCommand[0].replace('Answer', 'answer') + ' auxiliary="Do" negation="not"', ...unitCommand.slice(1),
  ]),
];

// An independently authored handoff, carrying the original syntax and raw
// source coordinates exposed by a successful semantic boundary.
export function verifiedPrefixInput({ text, syntax, turn = 'turn', owner, nominal, relation, fragment = false, kind }) {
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
  return [
    '@' + turn + ' turn.input text=' + JSON.stringify(text), grammar, formatSop(spans),
    '@obligation sem.answer_obligation turn=$' + turn + ' owner=$' + owner + ' nominal=$' + nominal + ' boundary=$' + boundary.id
      + ' split=' + split + ' token=' + JSON.stringify(token) + (relation ? ' relation=$' + relation : '')
      + ' kind=$answer.kind.' + kind + ' policy=$answer.policy' + refs('span', tail.map(wire => wire.id)),
    '@request tool.request_region turn=$' + turn + ' owner=$' + lexicalOwner + ' boundary=$' + boundary.id
      + ' split=' + split + ' boundary_token=' + JSON.stringify(token) + ' side=before policy=$answer.region.punctuation'
      + refs('tail', tail.map(wire => wire.id))
      + refs('input', [turn, boundary.id, lexicalOwner, 'answer.region.punctuation', ...tail.slice(1).map(wire => wire.id)]),
    '@receipt.request exec.receipt scope=syntax_to_semantics operation=tool.request_region activation=request writes=region',
    '@region tool.request_region_result query=$request turn=$' + turn + ' owner=$' + lexicalOwner + ' boundary=$' + boundary.id
      + ' status=verified start=0 end=' + split + ' text=' + JSON.stringify(text.slice(0, split)),
  ].join('\n');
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
    '@answer tool.answer_projection_result source=$source status=verified value="It is part of a fungus."'),
  boundaryCase('effect_verification', 'verification-refuses-to-cut-second-sentence',
    nativeLookup.replace('It is part of a fungus.', 'It is part of a fungus. It grows.'), '@answer tool.answer_projection_result source=$source status=mismatch'),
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

answerObligationCases.push(boundaryCase('syntax_to_plan', 'mixed-property-label-remains-unresolved',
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
