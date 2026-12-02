const wires = (...rows) => rows.flat().join('\n');
const q = JSON.stringify;
const base = 'urn:wordnet:3.1';
const predicate = (type) => base + ':relation:' + type;
const roleClass = base + ':lexname:noun.person';

function edge(id, subject, relation, object) {
  return '@' + id + ' kb.edge subject=' + q(subject) + ' predicate=' + q(predicate(relation)) + ' object=' + q(object)
    + ' source=fixture source_id=' + q(id);
}

function request(noun, { article = 'a', name, plural = false } = {}) {
  const text = 'Write ' + (plural ? 'stories' : 'a story') + ' about ' + article + ' ' + noun + (name ? ' named ' + name : '') + '.';
  return wires(
    '@turn turn.input text=' + q(text),
    '@clause syntax.clause form=imperative verb="Write" complement=$story',
    plural ? '@story syntax.nominal head="stories"' : '@story syntax.nominal dependent="a" head="story"',
    '@about syntax.relation marker="about" from=$story to=$topic',
    '@topic syntax.nominal dependent=' + q(article) + ' head=' + q(noun),
    name ? [
      '@relation syntax.relation from=$topic to=$named',
      '@named syntax.clause form=nonfinite verb="named" complement=$name',
      '@name syntax.nominal head=' + q(name),
    ] : [],
  );
}

function goal(label, named = false) {
  return '@goal plan.artifact_goal source=$clause object=$story artifact=story topic_source=$topic topic=' + q(label)
    + (named ? ' name_source=$name' : '');
}

function graph(noun) {
  const lemma = base + ':lemma:en:' + noun;
  const sense = base + ':sense:n:001:1:' + noun;
  const synset = base + ':n:001';
  const first = edge('edge.sense', lemma, 'has_sense', sense);
  const second = edge('edge.synset', sense, 'in_synset', synset);
  const third = edge('edge.class', synset, 'lexical_domain', roleClass);
  return { sketch: wires(first, second, third),
    source: wires('@alias kb.label term=' + q(lemma) + ' text=' + q(noun) + ' source=fixture source_id="lemma"',
      first, second, third) };
}

function example(stage, name, input, expected, graph) {
  return { id: stage + '/lexical-path/' + name, family: 'lexical-path', stage, input, expected, ...(graph && { graph }) };
}

const lexicon = graph('archivist');
const result = '@proof ground.path_result status=path_found terminal=' + q(roleClass)
  + ' evidence=$edge.sense evidence=$edge.synset evidence=$edge.class';
const role = '@actor plan.actor_binding goal=$goal domain=burrower actor="The rabbit"';

export const graphPathCases = [
  example('syntax_to_plan', 'unknown-clean-role-reads-source-edges',
    request('archivist', { article: 'an' }),
    wires(goal('an archivist'), result, lexicon.sketch), lexicon.source),
  example('syntax_to_plan', 'bare-plural-cannot-license-a-single-character-plan',
    request('archivist', { article: 'an', plural: true }), goal('an archivist'), lexicon.source),
  example('syntax_to_plan', 'declared-role-never-queries-lexical-graph',
    request('rabbit'), wires(goal('a rabbit'), role), graph('rabbit').source),
  example('syntax_to_plan', 'definite-topic-does-not-license-lexical-role',
    request('archivist', { article: 'the' }), goal('the archivist'), lexicon.source),
  example('syntax_to_plan', 'unavailable-source-stays-explicit',
    request('archivist', { article: 'an' }),
    wires(goal('an archivist'), '@proof ground.path_result status=path_unavailable')),
];
graphPathCases.at(-1).storage = 'unavailable';

function refined({ named = false, status = 'path_found', terminal = roleClass } = {}) {
  const prefix = request('archivist', { article: 'an', ...(named && { name: 'Mara' }) });
  const fixture = wires(
    '@fixture.choose ground.path_role policy=fixture.policy terminal=' + q(roleClass) + ' domain=fixture_role',
    '@fixture.policy graph.path_policy subject_namespace="urn:test:lemma:" step=$fixture.step hop_limit=4 query_limit=4 evidence_limit=4',
    '@fixture.step graph.path_step predicate="urn:test:step"',
    '@probe ground.path_probe request=$goal policy=$fixture.policy label="archivist" input=$fixture.policy input=$fixture.step',
    '@local state.problem domain=fixture_role initial=at_desk target=filed entity="one folder"',
    '@action state.action domain=fixture_role event=file priority=1 requires=at_desk adds=filed',
  );
  const evidence = '@proof ground.path_result probe=$probe status=' + status
    + (status === 'path_found' ? ' terminal=' + q(terminal) : '')
    + ' evidence=$edge.sense evidence=$edge.synset evidence=$edge.class';
  return wires(prefix, goal('an archivist', named), fixture, evidence, lexicon.sketch);
}
const binding = (actor, role) =>
  '@actor plan.actor_binding goal=$goal domain=fixture_role evidence_source=$proof actor=' + q(actor)
  + (role ? ' role=' + q(role) : '');
const step = '@step plan.state_step plan=$plan action=$action ordinal=1 before=at_desk after=at_desk after=filed';
const plan = '@plan plan.state_plan goal=$goal binding=$actor problem=$local status=ready step=$step';
graphPathCases.push(
  example('plan_refinement', 'verified-class-binds-anonymous-actor',
    refined(), wires(binding('The archivist'), step, plan)),
  example('plan_refinement', 'verified-class-preserves-explicit-name-and-role',
    refined({ named: true }), wires(binding('Mara', 'an archivist'), step, plan)),
  example('plan_refinement', 'mixed-classes-do-not-bind-actor',
    refined({ status: 'path_ambiguous' }), ''),
  example('plan_refinement', 'unmapped-artifact-does-not-bind-actor',
    refined({ terminal: base + ':lexname:noun.artifact' }), ''),
);
