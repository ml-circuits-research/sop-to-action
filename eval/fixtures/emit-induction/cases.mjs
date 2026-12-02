// Each expected statement is written explicitly. These cases are specified
// independently of the enumerator and the installed rule's emit clause.
function fixture(id, { attribute, entity, value, planLabel = entity, goalLabel = planLabel,
  status = 'found', evidence = true, pair = false, expected }) {
  const ref = (name) => '$' + id + '.' + name;
  const wire = (name, fields) => '@' + id + '.' + name + ' ' + fields;
  const q = JSON.stringify;
  const input = [
    wire('clause', 'syntax.clause form=interrogative verb="is"'),
    wire('property', 'syntax.nominal head=' + q(attribute)),
    wire('subject', 'syntax.nominal head=' + q(goalLabel)),
    wire('relation', 'syntax.relation marker="of" from=' + ref('property') + ' to=' + ref('subject')),
    wire('goal', 'plan.goal source=' + ref('clause') + ' property_source=' + ref('relation')
      + ' relation=fixture_property label=' + q(goalLabel) + (pair ? ' right_label="Second subject"' : '')),
    wire('method', 'plan.method operation=graph_lookup relation=fixture_property limit=6'),
    wire('step', 'plan.step goal=' + ref('goal') + ' method=' + ref('method')
      + ' operation=graph_lookup relation=fixture_property limit=6 label=' + q(planLabel)),
    wire('edge', 'kb.edge subject="urn:fixture:subject" predicate="urn:fixture:predicate" object="urn:fixture:target" source=fixture source_id=' + q(id)),
    wire('result', 'tool.result step=' + ref('step') + ' relation=fixture_property status=' + status
      + ' label=' + q(entity) + (value === undefined ? '' : ' value=' + q(value))
      + (evidence ? ' evidence=' + ref('edge') : '')),
  ].join('\n');
  const output = expected ? wire('statement', 'cnl.property_statement result=$' + expected[0]
    + ' attribute=' + q(expected[1]) + ' entity=' + q(expected[2]) + ' value=' + q(expected[3])) : '';
  return { id, input, output };
}

export const train = [
  fixture('alpha', {
    attribute: 'capital', entity: 'Camden', value: 'Camden',
    expected: ['alpha.result', 'capital', 'Camden', 'Camden'],
  }),
  fixture('beta', {
    attribute: 'Author', entity: 'A Garden Record', value: 'Mara Fen',
    expected: ['beta.result', 'author', 'A Garden Record', 'Mara Fen'],
  }),
  fixture('gamma', {
    attribute: 'Currency', entity: 'Fen County', value: 'harbor crown',
    planLabel: 'Fen County alias', goalLabel: 'The County of Fen',
    expected: ['gamma.result', 'currency', 'Fen County', 'harbor crown'],
  }),
];

export const holdout = [
  fixture('delta', {
    attribute: 'Author', entity: 'Mara Fen', value: 'A Garden Record', planLabel: 'A Garden Record',
    expected: ['delta.result', 'author', 'Mara Fen', 'A Garden Record'],
  }),
  fixture('echo', {
    attribute: 'Birthplace', entity: 'Sofia Spring', value: 'Owl Bay',
    expected: ['echo.result', 'birthplace', 'Sofia Spring', 'Owl Bay'],
  }),
  fixture('foxtrot', {
    attribute: 'Capital', entity: 'Haven', value: 'Haven',
    expected: ['foxtrot.result', 'capital', 'Haven', 'Haven'],
  }),
  fixture('missing', {
    attribute: 'Capital', entity: 'Moorfield', status: 'missing', evidence: false,
  }),
  fixture('unsourced', {
    attribute: 'Capital', entity: 'Cliffward', value: 'Dovetail', evidence: false,
  }),
  fixture('pair', {
    attribute: 'Author', entity: 'A Field Record', value: 'Elder Holt', pair: true,
  }),
];
