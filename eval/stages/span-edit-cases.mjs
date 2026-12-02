export const spanEditCases = [];

const policy = 'boundary=word quotes=opaque case=initial max_chars=1200 max_candidates=100'
  + ' word_joiner="\'" word_joiner="’" equivalent="’\'"'
  + ' quote_open="“" quote_close="”" quote_open="‘" quote_close="’"';

function fixture(name, { text, pairs, status, output, spans = [], config = policy, proof, planRules, absentText = false }) {
  const stage = 'tool_execution';
  const family = 'span-edit';
  const header = 'Expand the contractions in this passage: ';
  const refs = pairs.map((_, index) => 'rule.' + index);
  const rules = refs.map((ref) => ' rule=$' + ref).join('');
  const inputRules = refs.map((ref) => ' input=$' + ref).join('');
  const scope = 'plan=$step passage=$passage policy=$fixture_policy' + rules
    + ' input=$step input=$passage input=$fixture_policy' + inputRules;
  const plan = [
    '@turn turn.input text=' + JSON.stringify(header + text),
    '@clause syntax.clause form=imperative verb="Expand"',
    '@passage turn.passage turn=$turn boundary="edit" directive_end=' + (header.length - 2)
      + ' start=' + header.length + ' end=' + (header.length + text.length) + ' text=' + JSON.stringify(text),
    '@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions',
    '@fixture_policy tool.edit_policy ' + config,
    '@fixture_method plan.edit_method requirement=expand_contractions family=fixture policy=$fixture_policy claim=literal_edit',
    '@step plan.edit_step goal=$goal passage=$passage method=$fixture_method policy=$fixture_policy claim=literal_edit' + (planRules ? planRules.map((index) => ' rule=$' + refs[index]).join('') : rules),
    ...pairs.map(([from, to], index) => '@' + refs[index] + ' tool.edit_rule family=fixture from='
      + JSON.stringify(from) + ' to=' + JSON.stringify(to)),
  ];
  const spanWires = (spec) => spec.map(([start, original, replacement, index], ordinal) =>
    '@span.' + ordinal + ' tool.edit_span passage=$passage rule=$' + refs[index] + ' start=' + start
      + ' end=' + (start + original.length) + ' original=' + JSON.stringify(original)
      + ' replacement=' + JSON.stringify(replacement));
  const spanRefs = (spec, key = 'span') => spec.map((_, index) => ' ' + key + '=$span.' + index).join('');
  const activation = proof
    ? [...spanWires(proof.spans), '@apply tool.edit_apply ' + scope + ' status=' + proof.status
      + spanRefs(proof.spans) + spanRefs(proof.spans, 'input')]
    : ['@scan tool.edit_scan ' + scope];
  const expected = [
    ...spanWires(spans),
    '@result tool.edit_result plan=$step passage=$passage status=' + status + spanRefs(spans)
      + (output === undefined ? '' : ' text=' + JSON.stringify(output)),
  ];
  spanEditCases.push({
    id: [stage, family, name].join('/'), stage, family, input: [...plan, ...activation].join('\n'),
    expected: expected.join('\n'), ...(absentText && { absent: { result: ['text', 'span'] } }),
  });
}

const variants = [["we're", 'we are'], ["I'm", 'I am'], ['I', 'The author']];
const coated = '🧪  We’re outside.\r\n“we\'re here,” she wrote.\r\nI\'m still here; WE\'RE elsewhere.\t';
fixture('literal-proof-with-unicode-and-opaque-quotation', {
  text: coated, pairs: variants, status: 'changed',
  spans: [[coated.indexOf('We’re'), 'We’re', 'We are', 0], [coated.indexOf("I'm"), "I'm", 'I am', 1]],
  output: '🧪  We are outside.\r\n“we\'re here,” she wrote.\r\nI am still here; WE\'RE elsewhere.\t',
});
fixture('nested-quotation-and-possessive-joiners', {
  text: '“‘we’re ready,’ she said.” Students’ notes remain.', pairs: [["we're", 'we are'], ['Students', 'Pupils']],
  status: 'unchanged', output: '“‘we’re ready,’ she said.” Students’ notes remain.',
});
fixture('literal-mode-can-edit-inside-words', {
  text: 'snowfall', pairs: [['fall', 'drift']], config: 'boundary=literal quotes=literal max_chars=1200 max_candidates=100',
  status: 'changed', output: 'snowdrift', spans: [[4, 'fall', 'drift', 0]],
});
fixture('unmatched-quote-refuses-all-edits', {
  text: 'We’re outside. “we’re inside.', pairs: variants, status: 'invalid', absentText: true,
});
fixture('collision-at-same-offset', {
  text: 'He’s ready.', pairs: [["he's", 'he is'], ["he's", 'he has']], status: 'ambiguous', absentText: true,
});
fixture('overlapping-distinct-phrases', {
  text: 'We’re gonna start.', pairs: [["we're", 'we are'], ["we're gonna", 'we are going to']],
  status: 'ambiguous', absentText: true,
});
fixture('identical-overlap-is-one-proved-edit', {
  text: 'We’re ready.', pairs: [["we're", 'we are'], ['we’re', 'we are']],
  status: 'changed', output: 'We are ready.', spans: [[0, 'We’re', 'We are', 0]],
});
fixture('candidate-budget-refuses-all-edits', {
  text: 'We’re ready. We’re late.', pairs: variants,
  config: policy.replace('max_candidates=100', 'max_candidates=1'), status: 'limit', absentText: true,
});
fixture('proof-cannot-hide-a-match', {
  text: 'We’re ready. We’re late.', pairs: variants,
  proof: { status: 'ready', spans: [[0, 'We’re', 'We are', 0]] }, status: 'invalid', absentText: true,
});
fixture('proof-cannot-forge-replacement', {
  text: 'We’re ready.', pairs: variants,
  proof: { status: 'ready', spans: [[0, 'We’re', 'We were', 0]] }, status: 'invalid', absentText: true,
});
fixture('proof-cannot-reorder-spans', {
  text: 'We’re ready. We’re late.', pairs: variants,
  proof: { status: 'ready', spans: [[13, 'We’re', 'We are', 0], [0, 'We’re', 'We are', 0]] },
  status: 'invalid', absentText: true,
});
fixture('malformed-non-bmp-equivalence-refuses-edit', {
  text: 'We’re ready.', pairs: variants, config: policy + ' equivalent="😀x"',
  status: 'invalid', absentText: true,
});

fixture('line-rewrite-cannot-collapse-source-layout', {
  text: 'First line.\nSecond line.', pairs: [['line.\nSecond', 'passage. Second']],
  status: 'invalid', absentText: true,
});

fixture('activation-rules-must-match-the-plan', {
  text: 'We’re ready; I am nearby.', pairs: variants, planRules: [1, 2],
  status: 'invalid', absentText: true,
});

const escapedQuote = '"He said \\"we\'re here\\" yesterday." We’re outside.';
fixture('escape-keeps-inner-delimiters-opaque', {
  text: escapedQuote, pairs: variants,
  config: policy + ' quote_open=' + JSON.stringify('"') + ' quote_close=' + JSON.stringify('"')
    + ' escape=' + JSON.stringify('\\'),
  status: 'changed', output: escapedQuote.replace('We’re', 'We are'),
  spans: [[escapedQuote.indexOf('We’re'), 'We’re', 'We are', 0]],
});

const protectedPolicy = policy + ' protect=url protect=email';
const addressRules = [['FYI', 'for your information'], ['ASAP', 'as soon as possible'], ["I'm", 'I am']];
const addressSource = "Email FYI+tag@Example.ORG and visit (HTTPS://Example.org/term_(ASAP)), ASAP. I'm available.";
fixture('protected-addresses-preserve-adjacent-prose', {
  text: addressSource, config: protectedPolicy, pairs: addressRules, status: 'changed',
  output: 'Email FYI+tag@Example.ORG and visit (HTTPS://Example.org/term_(ASAP)), as soon as possible. I am available.',
  spans: [[addressSource.lastIndexOf('ASAP'), 'ASAP', 'as soon as possible', 1],
    [addressSource.indexOf("I'm"), "I'm", 'I am', 2]],
});
const nestedAddress = "“‘https://example.org/ASAP’ and FYI,” she wrote. <www.Example.org/ASAP> FYI.";
fixture('address-protection-composes-with-nested-quotations', {
  text: nestedAddress, config: protectedPolicy, pairs: addressRules, status: 'changed',
  output: '“‘https://example.org/ASAP’ and FYI,” she wrote. <www.Example.org/ASAP> for your information.',
  spans: [[nestedAddress.lastIndexOf('FYI'), 'FYI', 'for your information', 0]],
});
const forgedAddress = 'FYI@example.org, FYI.';
fixture('forged-apply-span-inside-address-is-rejected', {
  text: forgedAddress, config: protectedPolicy, pairs: addressRules,
  proof: { status: 'ready', spans: [[0, 'FYI', 'for your information', 0]] },
  status: 'invalid', absentText: true,
});
fixture('address-protection-is-opt-in', {
  text: 'FYI@example.org', pairs: addressRules, status: 'changed',
  output: 'for your information@example.org', spans: [[0, 'FYI', 'for your information', 0]],
});
const lowerAddresses = "Send asap@host.example; see https://host.example/?key=asap#anchor. (I'm ready.)";
fixture('lowercase-address-query-and-fragment-stay-verbatim', {
  text: lowerAddresses, config: protectedPolicy, pairs: [['asap', 'as soon as possible'], ["I'm", 'I am']],
  status: 'changed', output: 'Send asap@host.example; see https://host.example/?key=asap#anchor. (I am ready.)',
  spans: [[lowerAddresses.indexOf("I'm"), "I'm", 'I am', 1]],
});
