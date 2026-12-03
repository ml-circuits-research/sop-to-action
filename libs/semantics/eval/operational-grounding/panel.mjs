// Authored saved readings. The panel does not invoke or adapt BrainVSS.
// Each question follows a freshly interpreted topic proposal in its conversation.
export const entity = id => 'http://www.wikidata.org/entity/' + id;
export const predicate = id => 'http://www.wikidata.org/prop/direct/' + id;

export const labels = {
  Portugal: ['Q45'], Sweden: ['Q34'], Denmark: ['Q35'],
  Aster: ['Q9000101'], Beacon: ['Q9000102'], Comet: ['Q9000103'],
  Folio: ['Q9000111'], Glimmer: ['Q9000112'], Harbor: ['Q9000113'],
  Atlas: ['Q9000121', 'Q9000122'], Mirage: ['Q9000131'],
  Stowaway: ['Q9000141'], Otherworld: ['urn:outside:world'],
};
export const triples = [
  ['Q45', 'P36', 'Q597'], ['Q34', 'P36', 'Q1754'], ['Q35', 'P36', 'Q1748'],
  ['Q45', 'P38', 'Q4916'], ['Q34', 'P37', 'Q9027'],
  ['Q9000101', 'P176', 'Q9000201'], ['Q9000102', 'P57', 'Q9000202'],
  ['Q9000103', 'P176', 'Q9000203'], ['Q9000111', 'P50', 'Q9000211'],
  ['Q9000112', 'P57', 'Q9000212'], ['Q9000113', 'P50', 'Q9000213'],
  ['Q9000121', 'P36', 'Q9000221'], ['Q9000122', 'P31', 'Q9000222'],
  ['Q9000131', 'P31', 'Q9000223'], ['Q9000224', 'P36', 'Q9000131'],
  ['Q9000141', 'P36', 'Q9000231', 'w3c_rdf'],
  ['urn:outside:world', 'P36', 'Q9000232', 'w3c_rdf'],
];
export const termPredicates = {
  capital: 'P36', currency: 'P38', 'official language': 'P37', motto: 'P1451',
  manufacturer: 'P176', director: 'P57', author: 'P50',
};

// tuple fields: prefix topic, current local entity, property, expected status,
// selected entity, positively supported entities, open entities, excluded entities.
const sweep = (topic, local, rows) => rows.map(row => [topic, local, ...row]);
export const panel = [
  { id: 'countries', questions: sweep('Portugal', 'Sweden', [
    ['capital', 'tie', null, ['Portugal', 'Sweden']],
    ['currency', 'assumed', 'Portugal', ['Portugal'], ['Sweden']],
    ['official language', 'assumed', 'Sweden', ['Sweden'], ['Portugal']],
    ['motto', 'no_positive_support', null, [], ['Portugal', 'Sweden']],
    ['anthem', 'unlicensed_term'],
    ['capital', 'assumed', 'Sweden', ['Sweden'], [], ['Portugal'], { forbid: 'Q597' }],
    ['capital', 'assumed', 'Portugal', ['Portugal'], [], ['Sweden'], { forbid: 'Q1754' }],
    ['capital', 'assumed', 'Portugal', ['Portugal'], ['Sweden'], [], { require: 'Q597' }],
    ['capital', 'no_positive_support', null, [], ['Portugal', 'Sweden'], [], { require: 'Q1' }],
    ['capital', 'conflicting_constraint', null, [], [], [], { require: 'Q597', forbid: 'Q597' }],
  ]) },
  { id: 'changed-history', questions: [
    ...sweep('Denmark', 'Sweden', [
      ['capital', 'tie', null, ['Denmark', 'Sweden']],
      ['currency', 'no_positive_support', null, [], ['Denmark', 'Sweden']],
      ['official language', 'assumed', 'Sweden', ['Sweden'], ['Denmark']],
    ]),
    ...sweep('Portugal', 'Sweden', [
      ['currency', 'assumed', 'Portugal', ['Portugal'], ['Sweden']],
      ['currency', 'assumed', 'Portugal', ['Portugal'], ['Sweden']],
    ]),
  ] },
  { id: 'products-films', form: 'of', questions: sweep('Aster', 'Beacon', [
    ['manufacturer', 'assumed', 'Aster', ['Aster'], ['Beacon']],
    ['director', 'assumed', 'Beacon', ['Beacon'], ['Aster']],
    ['author', 'no_positive_support', null, [], ['Aster', 'Beacon']],
    ['director', 'no_positive_support', null, [], ['Aster'], ['Beacon'], { forbid: 'Q9000202' }],
    ['manufacturer', 'no_positive_support', null, [], ['Beacon'], ['Aster'], { forbid: 'Q9000201' }],
  ]) },
  { id: 'books-films', questions: [
    ...sweep('Folio', 'Glimmer', [
      ['author', 'assumed', 'Folio', ['Folio'], ['Glimmer']],
      ['director', 'assumed', 'Glimmer', ['Glimmer'], ['Folio']],
      ['manufacturer', 'no_positive_support', null, [], ['Folio', 'Glimmer']],
    ]),
    ...sweep('Harbor', 'Glimmer', [
      ['author', 'assumed', 'Harbor', ['Harbor'], ['Glimmer']],
      ['director', 'assumed', 'Glimmer', ['Glimmer'], ['Harbor']],
    ]),
  ] },
  { id: 'adverse-evidence', questions: [
    ['Atlas', 'Sweden', 'capital', 'ambiguous_label', null, ['Sweden']],
    ['Mirage', 'Sweden', 'capital', 'assumed', 'Sweden', ['Sweden'], ['Mirage']],
    ['Uncharted', 'Sweden', 'capital', 'assumed', 'Sweden', ['Sweden'], ['Uncharted']],
    ['Otherworld', 'Sweden', 'capital', 'assumed', 'Sweden', ['Sweden'], ['Otherworld']],
    ['Stowaway', 'Sweden', 'capital', 'assumed', 'Sweden', ['Sweden'], ['Stowaway']],
    ['Uncharted', 'Mirage', 'capital', 'no_positive_support', null, [], ['Uncharted', 'Mirage']],
  ] },
  { id: 'unavailable', store: false, questions: [
    ['Portugal', 'Sweden', 'capital', 'unavailable'],
    ['Aster', 'Beacon', 'manufacturer', 'unavailable'],
    ['Atlas', 'Mirage', 'motto', 'unavailable'],
    ['Portugal', 'Sweden', 'anthem', 'unlicensed_term'],
  ] },
];
