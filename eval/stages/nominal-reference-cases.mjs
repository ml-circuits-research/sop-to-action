const quote = JSON.stringify;
const circuit = (...wires) => wires.flat().join('\n');
const turn = (text) => '@turn turn.input text=' + quote(text);

function nominal(id, head, ...dependents) {
  return '@' + id + ' syntax.nominal head=' + quote(head)
    + dependents.map((word) => ' dependent=' + quote(word)).join('');
}

function example(name, input, expected = '') {
  return { id: 'syntax_to_plan/nominal-reference/' + name, family: 'nominal-reference',
    stage: 'syntax_to_plan', input, expected };
}

function pair(left, right, { marked = false, criterion = false } = {}) {
  return circuit(
    '@clause syntax.clause form=imperative verb="Compare" complement=$' + (marked ? 'left' : 'operands'),
    nominal('left', ...left),
    nominal('right', ...right),
    marked ? '@with syntax.relation from=$left to=$right marker="with"'
      : '@operands syntax.coordination conjunction="and" conjunct=$left conjunct=$right',
    criterion ? [
      '@by syntax.relation from=$clause to=$criterion marker="by"',
      '@criterion syntax.nominal head="country"',
    ] : [],
  );
}

function pairGoal(left, right, criterion = false) {
  return '@goal plan.goal source=$clause relation=' + (criterion ? 'country criterion=country' : 'description')
    + ' label=' + quote(left) + ' right_label=' + quote(right);
}

const focus = '@carried session.focus turn=1 kind=property relation=capital attribute="capital" entity="Belgium"';
const property = (owner) => circuit(
  '@clause syntax.clause form=interrogative verb="is" subject=$property complement=$question',
  '@question syntax.nominal head="What"',
  '@property syntax.nominal head="capital" dependent="the"',
  nominal('owner', ...owner),
  '@of syntax.relation from=$property to=$owner marker="of"',
);
const directed = (owner) => circuit(
  '@clause syntax.clause form=interrogative auxiliary="Could" verb="tell" subject=$listener complement=$recipient complement=$property',
  '@listener syntax.nominal head="you"',
  '@recipient syntax.nominal head="us"',
  '@property syntax.nominal head="capital" dependent="the"',
  nominal('owner', ...owner),
  '@of syntax.relation from=$property to=$owner marker="of"',
);
const propertyGoal = (label) => '@goal plan.goal source=$clause relation=capital property_source=$of label=' + quote(label);

export const nominalReferenceCases = [
  example('right-demonstrative-operand',
    circuit(turn('Compare Portugal and that one.'), pair(['Portugal'], ['one', 'that']))),
  example('left-pronoun-operand-in-marked-pair',
    circuit(turn('Compare them with Portugal.'), pair(['them'], ['Portugal'], { marked: true }))),
  example('fused-demonstrative-in-criterion-pair',
    circuit(turn('Compare that person and Portugal by country.'),
      pair(['that person'], ['Portugal'], { criterion: true }))),
  example('pronoun-in-marked-criterion-pair',
    circuit(turn('Compare Portugal with her by country.'),
      pair(['Portugal'], ['her'], { marked: true, criterion: true }))),
  example('bare-demonstrative',
    circuit(turn('Compare Portugal and those.'), pair(['Portugal'], ['those']))),
  example('exact-acronym-remains-a-name',
    circuit(turn('Compare US with Portugal.'), pair(['US'], ['Portugal'], { marked: true })),
    pairGoal('US', 'Portugal')),
  example('incidental-demonstrative-not-in-determiner-position',
    circuit(turn('Compare The that Clause and The This Collection.'),
      pair(['Clause', 'The', 'that'], ['Collection', 'The', 'This'])),
    pairGoal('The that Clause', 'The This Collection')),
  example('caseful-title-remains-a-name',
    circuit(turn('Compare That Little Island and Portugal.'),
      pair(['Little Island', 'That'], ['Portugal'])),
    pairGoal('That Little Island', 'Portugal')),
  example('property-demonstrative-owner',
    circuit(turn('What is the capital of this country?'), property(['country', 'this']))),
  example('carried-frame-does-not-resolve-owner',
    circuit(turn('What is the capital of that country?'), property(['country', 'that']), focus)),
  example('property-acronym-owner',
    circuit(turn('What is the capital of US?'), property(['US'])), propertyGoal('US')),
  example('irrelevant-listener-and-recipient',
    circuit(turn('Could you tell us the capital of Portugal?'), directed(['Portugal'])), propertyGoal('Portugal')),
  example('only-property-owner-is-guarded',
    circuit(turn('Could you tell us the capital of it?'), directed(['it']))),
];
