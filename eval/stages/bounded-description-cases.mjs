export const boundedDescriptionCases = [];

function fixture(stage, name, input, expected = '', absent) {
  const family = 'bounded-description';
  boundedDescriptionCases.push({
    id: [stage, family, name].join('/'), stage, family,
    input: input.flat().join('\n'), expected: [expected].flat().join('\n'), ...(absent && { absent }),
  });
}

const nominal = (id, head, dependents = []) => [
  '@' + id, 'syntax.nominal', ...dependents.map(word => 'dependent=' + JSON.stringify(word)),
  'head=' + JSON.stringify(head),
].join(' ');
const subject = (label, source = 'subject') =>
  '@subject_binding plan.description_subject goal=$goal source=$' + source + ' label=' + JSON.stringify(label);
const goal = '@goal plan.artifact_goal source=$request object=$description artifact=description';
const exact = (count, source = 'description') =>
  '@bound plan.output_bound goal=$goal source=$' + source + ' unit=sentence min=' + count + ' max=' + count;
const countEdge = '@count syntax.relation marker="in" from=$request to=$quantity attachment=ambiguous';

function syntax(name, {
  text, verb = 'Write', artifact = ['a', 'two', 'sentence'], entity = ['Saturn'],
  marker = 'of', owner = 'description', additional = [], expected = [],
}) {
  fixture('syntax_to_plan', name, [
    '@turn.input turn.input text=' + JSON.stringify(text),
    '@request syntax.clause form=imperative verb=' + JSON.stringify(verb) + ' complement=$description',
    nominal('description', 'description', artifact),
    '@target syntax.relation marker=' + JSON.stringify(marker) + ' from=$' + owner + ' to=$subject',
    nominal('subject', entity.at(-1), entity.slice(0, -1)),
    additional,
  ], expected);
}

syntax('proper-label-compound-of', {
  text: 'Write a two-sentence description of Saturn.',
  expected: [goal, subject('Saturn'), exact(2)],
});
syntax('common-label-compound-about', {
  text: 'Create a three-sentence description about photosynthesis.',
  verb: 'Create', marker: 'about', artifact: ['a', 'three', 'sentence'], entity: ['photosynthesis'],
  expected: [goal, subject('photosynthesis'), exact(3)],
});
syntax('multiword-entity-preserved', {
  text: 'Write a 2-sentence description of New York City.',
  artifact: ['a', '2', 'sentence'], entity: ['New', 'York', 'City'],
  expected: [goal, subject('New York City'), exact(2)],
});
syntax('postposed-owned-bound', {
  text: 'Write a description of Saturn in two sentences.',
  artifact: ['a'], additional: [countEdge, nominal('quantity', 'sentences', ['two'])],
  expected: [goal, subject('Saturn'), exact(2, 'quantity')],
});
syntax('missing-exact-bound', {
  text: 'Write a description of Saturn.', artifact: ['a'],
});
syntax('unresolved-pronoun', {
  text: 'Write a two-sentence description of it.', entity: ['it'],
});
syntax('unresolved-demonstrative', {
  text: 'Write a two-sentence description of this planet.', entity: ['this', 'planet'],
});
syntax('additional-artifact-adjective', {
  text: 'Write a short two-sentence description of Saturn.', artifact: ['a', 'short', 'two', 'sentence'],
});
syntax('additional-language-relation', {
  text: 'Write a two-sentence description of Saturn in French.',
  additional: ['@language.link syntax.relation marker="in" from=$description to=$language', nominal('language', 'French')],
});
syntax('subject-attached-to-quantity', {
  text: 'Write a description in two sentences of Saturn.',
  artifact: ['a'], owner: 'quantity', additional: [countEdge, nominal('quantity', 'sentences', ['two'])],
});
syntax('nonexact-bound', {
  text: 'Write a description of Saturn in up to two sentences.',
  artifact: ['a'], additional: [countEdge, nominal('quantity', 'sentences', ['up', 'to', 'two'])],
});
