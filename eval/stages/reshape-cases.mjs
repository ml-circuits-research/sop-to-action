const header = 'Reformat this source:';
const sourceStart = header.length + 2;
const quote = JSON.stringify;

export function reshapeInput(text, inputUnit, outputLayout, count, mutations = {}) {
  const original = header + '\r\n' + text;
  const fields = ' source=$passage input_unit=' + inputUnit + ' output_layout=' + outputLayout
    + (count === undefined ? '' : ' count=' + count);
  return [
    '@turn turn.input text=' + quote(original),
    '@passage turn.passage turn=$turn boundary="fixture" directive_end=' + (header.length - 1)
      + ' start=' + (mutations.start ?? sourceStart) + ' end=' + original.length + ' text=' + quote(text),
    '@clause syntax.clause form=imperative verb="Reformat"',
    '@goal plan.reshape_goal clause=$clause' + fields,
    '@fixture.method plan.reshape_method input_unit=' + inputUnit + ' output_layout=' + outputLayout,
    '@step plan.reshape_step goal=$goal method=$fixture.method' + fields,
    '@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$fixture.method',
  ].join('\n');
}

function expected(status, value, payloads = []) {
  const units = payloads.map(({ text, src, out }, index) =>
    '@unit' + index + ' tool.reshape_unit source=$passage source_start=' + (sourceStart + src)
    + ' source_end=' + (sourceStart + src + text.length)
    + ' output_start=' + out + ' output_end=' + (out + text.length) + ' text=' + quote(text));
  const result = '@result tool.reshape_result invocation=$call step=$step source=$passage status=' + status
    + (value === undefined ? '' : ' value=' + quote(value)) + units.map((_, index) => ' unit=$unit' + index).join('');
  return [...units, result].join('\n');
}

const family = 'source-reshape';
function example(id, input, expectedOutput, absent) {
  return { id: 'tool_execution/' + family + '/' + id, stage: 'tool_execution', family, input,
    expected: expectedOutput, ...(absent && { absent }) };
}

const first = 'Move 💡 to bay 2.';
const second = 'Seal crate 18.';
const prose = first + ' ' + first;
const numbered = '1. ' + first + '\r\n2. ' + second;

export const reshapeCases = [
  example('sentence-bullets-preserve-occurrences', reshapeInput(prose, 'sentence', 'bullet_lines', 2),
    expected('reshape_found', '- ' + first + '\n- ' + first, [
      { text: first, src: 0, out: 2 }, { text: first, src: first.length + 1, out: first.length + 5 },
    ])),
  example('numbered-lines-preserve-utf16-offsets', reshapeInput(numbered, 'numbered_line', 'single_paragraph'),
    expected('reshape_found', first + ' ' + second, [
      { text: first, src: 3, out: 0 }, { text: second, src: first.length + 8, out: first.length + 1 },
    ])),
  example('count-mismatch-publishes-no-partial-text', reshapeInput(prose, 'sentence', 'bullet_lines', 1),
    expected('reshape_count_mismatch'), { result: ['value', 'unit'] }),
  example('wrong-source-bounds', reshapeInput(prose, 'sentence', 'bullet_lines', 2, { start: sourceStart + 1 }),
    expected('reshape_invalid'), { result: ['value', 'unit'] }),
  example('mixed-list-markers', reshapeInput('1. Move it.\n2) Secure it.', 'numbered_line', 'single_paragraph'),
    expected('reshape_unsupported'), { result: ['value', 'unit'] }),
];
