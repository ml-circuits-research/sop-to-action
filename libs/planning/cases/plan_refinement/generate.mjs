const cases = [];

cases.push({
  id: 'plan_refinement/strategy-equivalence/closed-capital-goal',
  stage: 'plan_refinement',
  family: 'strategy-equivalence',
  resultPolicy: 'constraints',
  required: '@bound plan.step goal=$goal relation=capital label="Finland"',
  forbidden: '@wrong plan.step goal=$goal relation=population',
  signals: [
    { name: 'Direct capital predicate', expected: '@direct plan.step goal=$goal predicate="http://www.wikidata.org/prop/direct/P36"' },
    { name: 'Index lookup preference', expected: '@indexed plan.step goal=$goal method=$method.lookup' },
  ],
  origin: 'synthetic:closed goal independently permitting the declared index and graph methods',
  input: [
    '@question syntax.clause form=interrogative verb="is"',
    '@goal plan.goal source=$question relation=capital label="Finland"',
  ].join('\n'),
  variants: [
    { name: 'Index lookup', mode: 'exact', expected:
      '@step plan.step goal=$goal method=$method.lookup operation=lookup relation=capital label="Finland" limit=8' },
    { name: 'Direct graph lookup', mode: 'exact', expected:
      '@step plan.step goal=$goal method=$method.graph.capital operation=graph_lookup relation=capital label="Finland" predicate="http://www.wikidata.org/prop/direct/P36" subject_namespace="http://www.wikidata.org/entity/" limit=8' },
  ],
});

export { cases };
