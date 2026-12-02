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
const articleAlternative = (label) =>
  '@alternate plan.label_alternative goal=$goal nominal=$subject article="the" label=' + JSON.stringify(label);
syntax('determiner-keeps-literal-title-and-proves-fallback', {
  text: 'Write a two-sentence description of the Great Barrier Reef.',
  entity: ['the', 'Great', 'Barrier', 'Reef'],
  expected: [goal, subject('the Great Barrier Reef'), exact(2), articleAlternative('Great Barrier Reef')],
});
syntax('capitalized-article-keeps-literal-precedence', {
  text: 'Write a two-sentence description of The Who.',
  entity: ['The', 'Who'], expected: [goal, subject('The Who'), exact(2), articleAlternative('Who')],
});
syntax('indefinite-article-has-no-bounded-title-alternative', {
  text: 'Write a two-sentence description of a moon.',
  entity: ['a', 'moon'], expected: [goal, subject('a moon'), exact(2)],
});
syntax('postposed-owned-bound', {
  text: 'Write a description of Saturn in two sentences.',
  artifact: ['a'], additional: [countEdge, nominal('quantity', 'sentences', ['two'])],
  expected: [goal, subject('Saturn'), exact(2, 'quantity')],
});
syntax('unbounded-description-uses-ordinary-lookup', {
  text: 'Write a description of Saturn.', artifact: ['a'],
  expected: ['@goal plan.goal source=$request relation=description label="Saturn"'],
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
syntax('additional-subject-qualifier', {
  text: 'Write a two-sentence description of Saturn with its rings.',
  additional: ['@qualifier.link syntax.relation marker="with" from=$subject to=$qualifier',
    nominal('qualifier', 'rings', ['its'])],
});
syntax('subject-attached-to-quantity', {
  text: 'Write a description in two sentences of Saturn.',
  artifact: ['a'], owner: 'quantity', additional: [countEdge, nominal('quantity', 'sentences', ['two'])],
});
syntax('subject-cannot-be-the-measure-nominal', {
  text: 'Write a description of two sentences in two sentences.',
  artifact: ['a'], entity: ['two', 'sentences'],
  additional: ['@count syntax.relation marker="in" from=$request to=$subject'],
});
syntax('nonexact-bound', {
  text: 'Write a description of Saturn in up to two sentences.',
  artifact: ['a'], additional: [countEdge, nominal('quantity', 'sentences', ['up', 'to', 'two'])],
});

const directGoal = goal.replace('object=$description', 'object=$subject');
function direct(name, text, entity, measure, from, expected = [], additional = []) {
  fixture('syntax_to_plan', name, [
    '@turn.input turn.input text=' + JSON.stringify(text),
    '@request syntax.clause form=imperative verb="Describe" complement=$subject',
    nominal('subject', entity.at(-1), entity.slice(0, -1)),
    '@count syntax.relation marker="in" from=$' + from + ' to=$quantity',
    nominal('quantity', 'sentences', measure),
    additional,
  ], expected);
}
direct('direct-description-owned-by-subject', 'Describe Ganymede in two sentences.',
  ['Ganymede'], ['two'], 'subject', [directGoal, subject('Ganymede'), exact(2, 'quantity')]);
direct('direct-description-explicit-clause-bound', 'Describe Mars in exactly 2 sentences.',
  ['Mars'], ['exactly', '2'], 'request', [directGoal, subject('Mars'), exact(2, 'quantity')]);
direct('direct-description-nonexact-bound', 'Describe Ganymede in at least two sentences.',
  ['Ganymede'], ['at', 'least', 'two'], 'subject');
direct('direct-description-unresolved-reference', 'Describe those in 2 sentences.',
  ['those'], ['2'], 'request');
direct('direct-description-extra-nonfinite-clause', 'Describe Venus in 2 sentences using only one adjective.',
  ['Venus'], ['2'], 'subject', [], [
    '@usage syntax.clause form=nonfinite verb="using" complement=$adjective',
    '@usage.link syntax.relation from=$request to=$usage',
    nominal('adjective', 'adjective', ['only', 'one']),
  ]);

const origin = [
  '@request syntax.clause form=imperative verb="Write" complement=$description',
  nominal('description', 'description', ['a', 'two', 'sentence']),
  nominal('subject', 'Saturn'),
  goal,
];
const lookup = (method = 'method.lookup', limit = 8) =>
  '@step plan.step goal=$goal method=$' + method + ' operation=lookup label="Saturn" relation=description limit='
    + limit + ' bound=$bound subject=$subject_binding';

fixture('plan_refinement', 'single-sourced-lookup', [
  origin, subject('Saturn'), exact(2),
], lookup());
fixture('plan_refinement', 'inclusive-sentence-range', [
  origin, subject('Saturn'), exact(2).replace('min=2', 'min=1'),
], lookup());
fixture('plan_refinement', 'reversed-sentence-range', [
  origin, subject('Saturn'), exact(2).replace('min=2', 'min=3'),
]);
fixture('plan_refinement', 'scoped-method-wins', [
  origin, subject('Saturn'), exact(2),
  '@method.scoped plan.method operation=lookup relation=description limit=4',
], lookup('method.scoped', 4));
fixture('plan_refinement', 'two-scoped-methods-no-winner', [
  origin, subject('Saturn'), exact(2),
  '@method.first plan.method operation=lookup relation=description limit=4',
  '@method.second plan.method operation=lookup relation=description limit=2',
]);
fixture('plan_refinement', 'missing-bound', [
  origin, subject('Saturn'),
]);
fixture('plan_refinement', 'ambiguous-bound', [
  origin, subject('Saturn'), exact(2), exact(3).replace('@bound ', '@competing_bound '),
]);
fixture('plan_refinement', 'untrusted-subject-conflict', [
  origin, subject('Saturn'), subject('Earth').replace('@subject_binding ', '@competing_subject '), exact(2),
]);
fixture('plan_to_tool', 'lower-existing-record-lookup', [
  origin, subject('Saturn'), exact(2), '@method.lookup plan.method operation=lookup limit=8', lookup(),
], '@lookup tool.lookup input=$step');

const articleOrigin = origin.map(line => line.startsWith('@subject ') ? nominal('subject', 'Saturn', ['the']) : line);
const literalStep = lookup().replace('label="Saturn"', 'label="the Saturn"');
const alternateStep = lookup().replace('@step ', '@fallback ');
fixture('plan_refinement', 'definite-alternate-shares-origin-and-bound', [
  articleOrigin, subject('the Saturn'), exact(2), articleAlternative('Saturn'),
  '@article.identity graph.label_identity_policy namespace="http://www.wikidata.org/entity/" max_chars=256',
  '@identity.query graph.label_identity_query input=$article.identity literal="the Saturn" alternate="Saturn"',
  '@identity.result graph.label_identity_result query=$identity.query status=unobserved literal_count=0 alternate_count=0',
], [
  literalStep, alternateStep,
  '@choice plan.label_choice alternative=$alternate exact=$step fallback=$fallback',
]);
fixture('plan_refinement', 'competing-title-alternatives-preserve-exact-only', [
  articleOrigin, subject('the Saturn'), exact(2), articleAlternative('Saturn'),
  articleAlternative('a different Saturn').replace('@alternate ', '@other_alternate '),
], literalStep);
