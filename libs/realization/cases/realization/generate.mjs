const cases = [];

const literalRenderTexts = [
  ['empty', ''], ['whitespace', '  \t '], ['newline', 'one\r\ntwo'],
  ['non-bmp', 'A🚉B'], ['combining-mark', 'cafe\u0301'], ['code-fence', '```sop'],
  ['placeholder-as-data', '{text}'], ['quoted-hash', '"notes" #17'], ['backslash', 'C:\\atlas'],
  ['right-to-left', 'תחנה 7'],
];
const literalRenderPatterns = [
  ['whole-field', '{text}', value => value],
  ['prefix', 'Seen: {text}', value => 'Seen: ' + value],
  ['suffix', '{text} received', value => value + ' received'],
  ['repeat', '{text} / {text}', value => value + ' / ' + value],
  ['adjacent-repeat', '{text}{text}', value => value + value],
  ['delimited', '[{text}]', value => '[' + value + ']'],
  ['multiline', 'A\n{text}\nZ', value => 'A\n' + value + '\nZ'],
  ['static', 'Unavailable.', () => 'Unavailable.'],
  ['uppercase-placeholder-is-literal', '{TEXT} {text}', value => '{TEXT} ' + value],
  ['nested-bracket', '{{text}}', value => '{' + value + '}'],
];
for (const [patternId, pattern, expectedText] of literalRenderPatterns) {
  for (const [dataId, value] of literalRenderTexts) {
    cases.push({
      id: 'realization/literal-template-' + patternId + '/' + dataId,
      stage: 'realization',
      family: 'literal-template-' + patternId,
      status: expectedText(value).trim() ? 'quiescent' : 'contract',
      origin: 'synthetic:declared template structure and exact literal interpolation',
      context: '@template cnl.template status=unsupported pattern=' + JSON.stringify(pattern),
      input: '@turn turn.input text=' + JSON.stringify(value) + '\n@render cnl.render input=$turn input=$template',
      variants: [{ name: 'Exact rendered text', mode: 'exact',
        expected: '@reply chat.reply result=unsupported source=$turn template=$template text='
          + JSON.stringify(expectedText(value)) }],
    });
  }
}

export { cases };
