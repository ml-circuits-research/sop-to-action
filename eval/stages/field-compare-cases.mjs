const stage = 'tool_execution';
const family = 'field-comparison';

function compare(name, operands, field, status, { left = 'left', right = 'right', reads = [...new Set([left, right])] } = {}) {
  const ports = ' left=$' + left + ' right=$' + right + ' field=' + field;
  return {
    id: [stage, family, name].join('/'),
    stage,
    family,
    input: [...operands, '@call tool.field_compare' + ports + reads.map((id) => ' input=$' + id).join('')].join('\n'),
    expected: '@result tool.field_comparison activation=$call' + ports + ' status=' + status,
  };
}

const nominal = (id, fields) => '@' + id + ' syntax.nominal head="topic"' + (fields ? ' ' + fields : '');

export const fieldCompareCases = [
  compare('decoded-string-equality', [
    '@left turn.input text="Orchid"',
    '@right turn.input text="\\u004frchid"',
  ], 'text', 'equal'),
  compare('exact-string-difference', [
    '@left turn.input text="Orchid"',
    '@right turn.input text="orchid"',
  ], 'text', 'different'),
  compare('typed-empty-string', [
    '@left turn.input text=""',
    '@right turn.input text=""',
  ], 'text', 'equal'),
  compare('different-wire-type', [
    '@left turn.input text="Orchid"',
    nominal('right', ''),
  ], 'text', 'unavailable'),
  compare('field-missing', [nominal('left', 'dependent="blue"'), nominal('right', '')], 'dependent', 'unavailable'),
  compare('ambiguous-multiplicity', [
    nominal('left', 'dependent="blue" dependent="blue"'),
    nominal('right', 'dependent="blue"'),
  ], 'dependent', 'unavailable'),
  compare('same-wire', [nominal('left', 'dependent="blue"')], 'head', 'equal', { right: 'left' }),
  compare('same-wire-without-a-value', [nominal('left', '')], 'dependent', 'unavailable', { right: 'left' }),
  compare('missing-dependency-port', [nominal('left', ''), nominal('right', '')], 'head', 'unavailable', { reads: ['left'] }),
  compare('unexpected-dependency-port', [
    nominal('left', ''), nominal('right', ''), nominal('extra', ''),
  ], 'head', 'unavailable', { reads: ['left', 'extra', 'right'] }),
  compare('duplicate-dependency-port', [
    nominal('left', ''), nominal('right', ''),
  ], 'head', 'unavailable', { reads: ['left', 'right', 'left'] }),
];
