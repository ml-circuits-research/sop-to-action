// Check grammatical ownership independently of the IDs produced by a firing.
const relation = '@of syntax.relation from=$property to=$entity marker="of"';
function question({ who = 'What', name = 'capital', place = 'Portugal', swap = false, edge = relation } = {}) {
  return [
    '@q syntax.nominal head=' + JSON.stringify(who),
    '@property syntax.nominal dependent="the" head=' + JSON.stringify(name),
    '@entity syntax.nominal head=' + JSON.stringify(place),
    '@clause syntax.clause form=interrogative verb="is" ' +
      (swap ? 'subject=$q complement=$property' : 'subject=$property complement=$q'),
    edge,
  ].join('\n');
}
function goal(relation, label) {
  return '@goal plan.goal source=$clause property_source=$of relation=' + relation + ' label=' + JSON.stringify(label);
}
function example(stage, family, name, input, expected) {
  return { stage, family, id: [stage, family, name].join('/'), input, expected };
}
const ground = (name, input, expected) => example('syntax_to_plan', 'single-property-ownership', name, input, expected);
const refine = (name, input, expected) => example('plan_refinement', 'single-property-method', name, input, expected);
const custom = question({ name: 'inventor', who: 'Who', place: 'Gauge', swap: true });
const controlledGoal = custom + '\n' + goal('inventor', 'Gauge');
const method = '@laboratory plan.method operation=graph_lookup relation=inventor predicate="urn:test:inventor" subject_namespace="urn:instrument:" limit=3';

export const propertyCases = [
  ground('copular-complement', question(), goal('capital', 'Portugal')),
  ground('copular-subject-and-lexicon-extension',
    custom + '\n@word ground.property word="inventor" question="who" relation=inventor', goal('inventor', 'Gauge')),
  ground('wrong-role-for-relation', question({ edge: relation.replace('from=$property', 'from=$clause') }), ''),
  ground('temporal-qualifier', question() + '\n@then syntax.nominal head="1970"\n@during syntax.relation from=$clause to=$then marker="in"', ''),
  ground('unrecognized-property', question({ name: 'population' }), ''),
  ground('property-modifier', question().replace('dependent="the"', 'dependent="the" dependent="former"'), ''),
  ground('wrong-question-word', question({ who: 'Who' }), ''),
  refine('new-predicate-with-independent-namespace', controlledGoal + '\n' + method,
    '@selected plan.step goal=$goal method=$laboratory operation=graph_lookup label="Gauge" relation=inventor limit=3 predicate="urn:test:inventor" subject_namespace="urn:instrument:"'),
  refine('no-eligible-method', controlledGoal, ''),
  refine('competing-predicates', [controlledGoal, method, method.replace('@laboratory', '@archive').replace('urn:test:inventor', 'urn:archive:inventor')].join('\n'), ''),
];

const graphStep = '@step plan.step goal=$goal method=$laboratory operation=graph_lookup label="Gauge" relation=inventor limit=3 predicate="urn:test:inventor" subject_namespace="urn:instrument:"';
const sourceEdge = '@edge kb.edge subject="urn:instrument:42" predicate="urn:test:inventor" object="urn:person:7" source=fixture source_id="catalog:42"';
const found = '@result tool.result step=$step label="Gauge" relation=inventor status=found term="urn:person:7" value="Alice" evidence=$edge';
const statement = '@statement cnl.property_statement result=$result attribute="inventor" entity="Gauge" value="Alice"';
const render = '@render cnl.render input=$statement input=$template.property_statement';
const context = [controlledGoal, method, graphStep, sourceEdge, found].join('\n');
propertyCases.push(
  example('result_to_reply', 'single-property-statement', 'grounded-named-slots', context, statement + '\n' + render),
  example('realization', 'single-property-statement', 'render-evidence-and-template-reference',
    [context, statement, '@template.property_statement cnl.template scope=property_statement status=found pattern="The {attribute} of {entity} is {value}."', render].join('\n'),
    '@reply chat.reply text="The inventor of Gauge is Alice." result=found source=$statement template=$template.property_statement'),
);

propertyCases.push(
  example('result_to_reply', 'delivered-factual-focus', 'property-and-producing-turn',
    context + '\n@clock turn.context number=4',
    [statement, render, '@focus session.focus kind=property relation=inventor entity="Gauge" attribute="inventor" turn=4 result_id="result"'].join('\n')),
);

const carriedProperty = '@previous session.focus turn=1 kind=property relation=inventor attribute="inventor" entity="Meter"';
const continuedGoal = '@goal plan.goal source=$clause context=$previous property_source=$previous label="Gauge" relation=inventor';
propertyCases.push(example('result_to_reply', 'delivered-factual-focus', 'render-new-value-with-prior-property',
  [carriedProperty, '@clause syntax.clause form=fragment', continuedGoal, method, graphStep, sourceEdge, found].join('\n'),
  statement + '\n' + render));

// The request grammar, lexical operation, and bound property vary independently.
function directed({ verb = 'name', mood, person = 'you', recipient, noun = 'currency',
  entity = 'Japan', extraClause = '', extraNoun = '', extra = '', raw = 'A directed request.' } = {}) {
  const q = JSON.stringify;
  return [
    '@turn turn.input text=' + q(raw),
    '@clause syntax.clause form=' + (mood ? 'interrogative' : 'imperative') + ' verb=' + q(verb)
      + (mood ? ' auxiliary=' + q(mood) + ' subject=$actor' : '')
      + (recipient ? ' complement=$recipient' : '') + ' complement=$property' + extraClause,
    ...(mood ? ['@actor syntax.nominal head=' + q(person)] : []),
    ...(recipient ? ['@recipient syntax.nominal head=' + q(recipient)] : []),
    '@property syntax.nominal dependent="the" head=' + q(noun) + extraNoun,
    '@entity syntax.nominal head=' + q(entity), relation, extra,
  ].join('\n');
}

for (const [name, options, expected] of [
  ['simple-imperative', {}, goal('currency', 'Japan')],
  ['modal-object', { mood: 'Could', verb: 'IDENTIFY', noun: 'country' }, goal('country', 'Japan')],
  ['modal-with-recipient', { mood: 'would', verb: 'tell', recipient: 'us' }, goal('currency', 'Japan')],
  ['recipient-in-imperative', { verb: 'give', recipient: 'me', noun: 'author' }, goal('author', 'Japan')],
  ['negated', { extraClause: ' negation="not"' }, ''],
  ['wrong-recipient', { verb: 'tell', recipient: 'them' }, ''],
  ['wrong-agent', { mood: 'can', person: 'Kim' }, ''],
  ['missing-role', { verb: 'tell' }, ''],
  ['quoted', { raw: '"Name the currency of Japan."' }, ''],
  ['two-owners', { extra: '@other syntax.nominal head="Sato"' }, ''],
  ['conditional-modal', { mood: 'might' }, ''],
  ['temporal', { extraNoun: ' dependent="previous"' }, ''],
  ['data-declared-verb', { verb: 'specify', extra: '@new ground.request_form layout=object operation=property verb="specify"' }, goal('currency', 'Japan')],
  ['conflicting-operation', { extra: '@conflict ground.request_form layout=object operation=term_definition verb="name"' }, ''],
]) {
  propertyCases.push(example('syntax_to_plan', 'directed-property-ports', name, directed(options), expected));
}

for (const [name, term, fields, expected] of [
  ['modal-term', 'osmosis', '', '@goal plan.goal source=$clause relation=kind_definition label="osmosis"'],
  ['missing-referent', 'it', '', ''],
  ['creation-with-indefinite', 'variable', ' dependent="a"', ''],
]) {
  const input = ['@turn turn.input text=' + JSON.stringify('Could you define ' + (fields ? 'a ' : '') + term + '?'),
    '@clause syntax.clause form=interrogative auxiliary="could" verb="define" subject=$actor complement=$term',
    '@actor syntax.nominal head="you"', '@term syntax.nominal head=' + JSON.stringify(term) + fields].join('\n');
  propertyCases.push(example('syntax_to_plan', 'directed-description-ports', name, input, expected));
}
