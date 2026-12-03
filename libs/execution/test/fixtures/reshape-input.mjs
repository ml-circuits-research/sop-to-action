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
