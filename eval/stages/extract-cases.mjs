import { readFileSync } from 'node:fs';
import { suppliedPlanningEvidence } from './supplied-directive-cases.mjs';

const extractCases = [];
const wire = (...lines) => lines.flat().join('\n');
const quote = JSON.stringify;
const method = readFileSync(new URL('../../knowledge/preferences/defaults/extract.sop', import.meta.url), 'utf8');

function example(stage, family, name, input, expected, options = {}) {
  extractCases.push({ id: [stage, family, name].join('/'), stage, family, input, expected, ...options });
}

const sentences = [
  'Boxes are stacked.', 'River sensors record nitrate levels.', 'The florist delivered roses.',
  'River nitrate levels fell.', 'Paint dried.',
];
const passage = sentences.join(' ');
const source = (text) => {
  const directive = 'Summarize the passage.';
  const full = directive + '\n\n' + text;
  const start = directive.length + 2;
  return wire('@clause syntax.clause form=imperative verb="Summarize"',
    '@turn.input turn.input text=' + quote(full),
    '@passage turn.passage turn=$turn.input boundary="paragraph" directive_end=' + directive.length
      + ' start=' + start + ' end=' + full.length + ' text=' + quote(text));
};
const goal = (mode = 'max', limit) => '@goal plan.extract_goal source=$clause passage=$passage mode=' + mode
  + (limit ? ' limit=' + limit : '');
const step = (mode = 'max', limit = 2, methodId = 'method.extract') =>
  '@step plan.extract_step goal=$goal passage=$passage method=$' + methodId + ' mode=' + mode + ' limit=' + limit;
const call = '@call tool.segment_extract input=$step input=$passage input=$method.extract';

// Frozen directive graphs enter at the syntax boundary. The body is data even
// when it contains a second imperative or a question.
const body = 'Compare the two cities. What is their population?';
for (const [id, suffix, constraints, mode, limit] of [
  ['default', '', [], 'max'],
  ['word', ' in one sentence', ['one'], 'exact', 1],
  ['number', ' in exactly 3 sentences', ['exactly', '3'], 'exact', 3],
  ['maximum', ' in at most two sentences', ['at', 'most', 'two'], 'max', 2],
  ['conflicting', ' in three or four sentences', ['three', 'or', 'four']],
  ['unknown', ' in many sentences', ['many']],
]) {
  const header = 'Summarize this passage' + suffix;
  const text = header + ': ' + body;
  const count = constraints.length ? [
    '@quantity syntax.nominal head=' + quote(limit === 1 ? 'sentence' : 'sentences')
      + constraints.map(part => ' dependent=' + quote(part)).join(''),
    '@constraint syntax.relation from=$clause to=$quantity marker="in"',
  ] : [];
  const syntax = ['@clause syntax.clause form=imperative verb="Summarize" complement=$object',
    '@object syntax.nominal head="passage" dependent="this"', ...count];
  const input = wire('@turn turn.input text=' + quote(text),
    '@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=' + header.length
      + ' start=' + (header.length + 2) + ' end=' + text.length + ' text=' + quote(body),
    syntax, suppliedPlanningEvidence(header, syntax, 'clause', 'extract'));
  example('syntax_to_plan', 'extract-source-and-budget', id, input, mode ? goal(mode, limit) : '');
}

function suppliedNominalCase(name, header, clause, syntax, expected, { policy, purpose = 'extract', ...options } = {}) {
  const text = header + ': ' + body;
  const grammar = [clause, ...syntax];
  const input = wire('@turn turn.input text=' + quote(text),
    '@passage turn.passage turn=$turn boundary="nlu.envelope.' + purpose + '" directive_end=' + header.length
      + ' start=' + (header.length + 2) + ' end=' + text.length + ' text=' + quote(body),
    grammar, suppliedPlanningEvidence(header, grammar, 'clause', purpose), ...(policy ? [policy] : []));
  example('syntax_to_plan', 'supplied-nominal', name, input, expected, options);
}

const summarize = '@clause syntax.clause form=imperative verb="Summarize" complement=$object';
const report = '@object syntax.nominal head="report" dependent="this"';
suppliedNominalCase('standalone-demonstrative', 'Summarize the following', summarize,
  ['@object syntax.nominal head="following" dependent="the"'], goal());
suppliedNominalCase('report-with-owned-sentence-budget', 'Summarize this report in one sentence', summarize, [
  report, '@count syntax.nominal head="sentence" dependent="one"',
  '@in syntax.relation from=$clause to=$count marker="in"',
], goal('exact', 1));
suppliedNominalCase('ordinal-picks-a-different-source', 'Summarize the second report', summarize,
  ['@object syntax.nominal head="report" dependent="the" dependent="second"'], '');
suppliedNominalCase('qualified-report-is-not-silently-rebound', 'Summarize this report about nitrogen', summarize, [
  report, '@topic syntax.nominal head="nitrogen"', '@about syntax.relation from=$object to=$topic marker="about"',
], '');
suppliedNominalCase('recognized-sibling-is-not-the-owned-source', 'Summarize the second report and this article', summarize, [
  '@object syntax.nominal head="report" dependent="the" dependent="second"',
  '@sibling syntax.nominal head="article" dependent="this"',
  '@and syntax.relation from=$object to=$sibling marker="and"',
], '');

const nounPolicy = { withoutDefaults: ['supplied.nominal.source_nouns'],
  policy: '@supplied.nominal.source_nouns graph.value_class member="briefing"' };
const briefing = '@object syntax.nominal head="briefing" dependent="this"';
suppliedNominalCase('new-head-absent-from-policy', 'Summarize this briefing', summarize, [briefing], '');
suppliedNominalCase('substituted-policy-licenses-new-extract-head', 'Summarize this briefing', summarize,
  [briefing], goal(), nounPolicy);
suppliedNominalCase('substituted-policy-licenses-same-edit-head', 'Rewrite this briefing formally',
  '@clause syntax.clause form=imperative verb="Rewrite" complement=$object modifier="formally"',
  [briefing], '@goal plan.edit_goal source=$clause passage=$passage requirement=formal_register', { ...nounPolicy, purpose: 'edit' });
suppliedNominalCase('substituted-policy-does-not-license-ordinal', 'Summarize the second briefing', summarize,
  ['@object syntax.nominal head="briefing" dependent="the" dependent="second"'], '', nounPolicy);

suppliedNominalCase('postposed-selector-with-owned-budget', 'Summarize the report below in one sentence',
  summarize + ' modifier="below"', [
    '@object syntax.nominal head="report" dependent="the"',
    '@quantity syntax.nominal head="sentence" dependent="one"',
    '@limit syntax.relation from=$clause to=$quantity marker="in"',
  ], goal('exact', 1));
suppliedNominalCase('any-declared-noun-can-recover-a-deictic',
  'Summarize this briefing', summarize + ' modifier="briefing"', [
    '@object syntax.nominal head="this"',
  ], goal(), nounPolicy);

const note = '@object syntax.nominal head="note" dependent="the"';
const relativeEdge = '@relative_edge syntax.relation from=$object to=$relative marker="that"';
const following = '@relative syntax.clause form=declarative verb="follows"';
const localBudget = '@limit syntax.relation from=$relative to=$quantity marker="in"';
const singleBudget = '@quantity syntax.nominal head="sentence" dependent="a" dependent="single"';
suppliedNominalCase('relative-attached-exact-budget', 'Summarize the note that follows in a single sentence',
  summarize, [note, relativeEdge, following, localBudget, singleBudget], goal('exact', 1));
suppliedNominalCase('reduced-relative-attached-budget', 'Summarize the note shown below in a single sentence',
  summarize, [note, relativeEdge.replace(' marker="that"', ''),
    '@relative syntax.clause form=nonfinite verb="shown" modifier="below"', localBudget, singleBudget], goal('exact', 1));
suppliedNominalCase('relative-with-independent-object', 'Summarize the note that follows a rule in a single sentence',
  summarize, [note, relativeEdge, following + ' complement=$rule', '@rule syntax.nominal head="rule" dependent="a"',
    localBudget, singleBudget], '');
suppliedNominalCase('relative-predicate-extra-relation', 'Summarize the note shown below by Mira in a single sentence',
  summarize, [note, relativeEdge.replace(' marker="that"', ''), '@relative syntax.clause form=nonfinite verb="shown" modifier="below"',
    '@by syntax.relation from=$relative to=$author marker="by"', '@author syntax.nominal head="Mira"',
    localBudget, singleBudget], '');
suppliedNominalCase('relative-count-needs-licensed-projection', 'Summarize the note that follows in a single sentence',
  summarize, [note, relativeEdge, following, localBudget, singleBudget], '', {
    withoutDefaults: ['supplied.relative.task_attachments'],
  });
suppliedNominalCase('unsupported-outer-modifier-remains', 'Briefly summarize the note that follows in a single sentence',
  summarize.replace('"Summarize"', '"summarize"') + ' modifier="Briefly"',
  [note, relativeEdge, following, localBudget, singleBudget], '');

example('plan_refinement', 'extract-method-selection', 'default-budget',
  wire(source(passage), goal()), step());
example('plan_refinement', 'extract-method-selection', 'exact-requested-budget',
  wire(source(passage), goal('exact', 3)), step('exact', 3));
example('plan_refinement', 'extract-method-selection', 'scoped-method-uses-shared-preference',
  wire(source(passage), goal('exact'), method.replace('@method.extract', '@scoped')
    .replace('default_limit=2', 'mode=exact default_limit=1')), step('exact', 1, 'scoped'));
example('plan_refinement', 'extract-method-selection', 'equally-ranked-methods-abstain',
  wire(source(passage), goal(), method.replace('@method.extract', '@unscoped')), '');

example('plan_to_tool', 'extract-source-routing', 'bind-exact-passage-and-method',
  wire(source(passage), goal('exact', 2), step('exact', 2), method), call);

const span = (id, text, offset) => '@' + id + ' tool.source_sentence passage=$passage start=' + offset
  + ' end=' + (offset + text.length) + ' text=' + quote(text);
const score = (id, sentence, value) => '@' + id + ' tool.extract_score sentence=$' + sentence
  + (typeof value === 'number' ? ' score=' + value : ' duplicate_of=$' + value);
const selection = (status, mode, limit, scoreIds = [], spanIds = []) =>
  '@select tool.extract_selection invocation=$call.select passage=$passage status=' + status
  + ' mode=' + mode + ' limit=' + limit + scoreIds.map((id) => ' score=$' + id).join('')
  + spanIds.map((id) => ' span=$' + id).join('');
const result = (status, value) => '@result tool.extract_result selection=$select status=' + status
  + (value === undefined ? '' : ' value=' + quote(value));
const runtime = (text, mode, limit) => wire(source(text), goal(mode, limit), step(mode, limit), method, call);

function selectorExample(family, name, input, expected, options = {}) {
  example('tool_execution', family, name, input, expected, {
    ...options, internal: { 'call.select': 'tool.select_extract' },
  });
}

const ranked = sentences.map((text, i) => span('span' + i, text, passage.indexOf(text)));
const scores = [4, 60, 0, 75, 0].map((value, i) => score('score' + i, 'span' + i, value));
const scoreIds = scores.map((_, i) => 'score' + i);
for (const [mode, limit, selected] of [['max', 1, [3]], ['exact', 2, [1, 3]], ['max', 3, [0, 1, 3]]]) {
  selectorExample('extract-salience', mode + '-' + limit,
    runtime(passage, mode, limit),
    wire(ranked, scores, selection('extract_found', mode, limit, scoreIds, selected.map((i) => 'span' + i)),
      result('extract_found', selected.map((i) => sentences[i]).join(' '))));
}

const repeat = 'Dr. Vela measured 2.5 mm.';
const repeated = repeat + '\n' + repeat;
selectorExample('extract-source-losslessness', 'duplicate-does-not-fill-exact-budget',
  runtime(repeated, 'exact', 2),
  wire(span('first', repeat, 0), span('second', repeat, repeat.length + 1),
    score('one', 'first', 4), score('two', 'second', 'first'),
    selection('extract_short', 'exact', 2, ['one', 'two']), result('extract_short')),
  { absent: { two: ['score'], select: ['span'], result: ['value'] } });

for (const [text, limit, status] of [['  ', 2, 'extract_empty'], [passage, 9, 'extract_limit']]) {
  selectorExample('extract-source-losslessness', status,
    runtime(text, 'exact', limit), wire(selection(status, 'exact', limit), result(status)), { absent: { result: ['value'] } });
}

const quoted = 'She said, “We found the seed.”';
const checked = 'The lab tested it.';
const lines = quoted + '  ' + checked + '\n\n- Root inspection';
selectorExample('extract-source-losslessness', 'quotation-and-physical-line-boundaries',
  runtime(lines, 'exact', 3),
  wire(span('quote', quoted, 0), span('checked', checked, quoted.length + 2),
    span('item', '- Root inspection', quoted.length + checked.length + 4),
    score('qscore', 'quote', 4), score('cscore', 'checked', 0), score('iscore', 'item', 0),
    selection('extract_found', 'exact', 3, ['qscore', 'cscore', 'iscore'], ['quote', 'checked', 'item']),
    result('extract_found', [quoted, checked, '- Root inspection'].join(' '))));

// A strict reduction is a plan constraint even for a user-supplied passage.
const single = 'The nest stayed dry.';
selectorExample('extract-source-losslessness', 'strict-reduction-rejects-unchanged-source',
  runtime(single, 'max', 1).replace('plan.extract_step goal=', 'plan.extract_step strict_reduction=true goal='),
  wire(span('one', single, 0), score('first', 'one', 4),
    selection('extract_not_shorter', 'max', 1, ['first']) + ' strict_reduction=true', result('extract_not_shorter')),
  { absent: { result: ['value'] } });

const header = 'To: Mira\n\n';
const protectedAction = 'Please send the agenda.';
const background = 'The committee met. ';
const composed = header + background + protectedAction + ' Thanks again.';
const actionStart = header.length + background.length;
const artifact = '@passage session.artifact kind=email turn=1 reply_id="delivered" evidence_id="rendered"'
  + ' required_count=2 text=' + quote(composed);
const requirement = (id, budget, text, start) =>
  '@' + id + ' session.required_unit artifact=$passage role=content predicate=preserve argument="example"'
  + ' origin_id=' + quote(id) + ' origin_turn=1 budget=' + budget + ' start=' + start
  + ' end=' + (start + text.length) + ' text=' + quote(text);
const protectedSource = wire(artifact,
  requirement('header', 'structural', header, 0),
  requirement('action', 'sentence', protectedAction, actionStart),
  '@clause syntax.clause form=imperative verb="Shorten"',
  goal('exact', 1) + ' strict_reduction=true');
const protectedStep = step('exact', 1) + ' strict_reduction=true required_unit=$action required_unit=$header';
const protectedCall = call + ' input=$action input=$header';

example('plan_refinement', 'extract-required-content', 'collects-requirements-from-selected-artifact',
  protectedSource, protectedStep);
example('plan_to_tool', 'extract-required-content', 'routes-each-requirement-to-segmentation',
  wire(protectedSource, method, protectedStep), protectedCall);
selectorExample('extract-required-content', 'preserves-required-structure-and-action',
  wire(protectedSource, method, protectedStep, protectedCall),
  wire(span('header-span', header, 0) + ' budget=structural',
    span('background-span', background.trim(), header.length),
    span('action-span', protectedAction, actionStart),
    span('closing-span', 'Thanks again.', actionStart + protectedAction.length + 1),
    score('background-score', 'background-span', 4), score('action-score', 'action-span', 0),
    score('closing-score', 'closing-span', 0),
    selection('extract_found', 'exact', 1, ['background-score', 'action-score', 'closing-score'],
      ['header-span', 'action-span']) + ' strict_reduction=true',
    result('extract_found', header + protectedAction) + ' required_count=2',
    '@header-proof tool.extract_required_unit result=$result requirement=$header start=0 end=' + header.length
      + ' text=' + quote(header),
    '@action-proof tool.extract_required_unit result=$result requirement=$action start=' + header.length
      + ' end=' + (header.length + protectedAction.length) + ' text=' + quote(protectedAction)));

const selector = '@call.select tool.select_extract invocation=$call status=extract_limit input=$step input=$method.extract input=$passage';
example('result_to_reply', 'extract-rendering', 'oversized-budget-refusal-template',
  wire(runtime(passage, 'exact', 9), selector, selection('extract_limit', 'exact', 9), result('extract_limit')),
  '@request cnl.render input=$result input=$extract.limit');
example('realization', 'extract-rendering', 'refusal-does-not-publish-excerpts',
  wire(runtime(passage, 'exact', 9), selector, selection('extract_limit', 'exact', 9), result('extract_limit'),
    '@extract.limit cnl.template scope=extract status=extract_limit '
      + 'pattern="The passage or requested sentence count exceeds the supported extractive summary limits."',
    '@request cnl.render input=$result input=$extract.limit'),
  '@answer chat.reply source=$result template=$extract.limit result=extract_limit '
    + 'text="The passage or requested sentence count exceeds the supported extractive summary limits."');

const shortSelector = selector.replace('status=extract_limit', 'status=ready');
example('result_to_reply', 'extract-rendering', 'short-exact-budget-refusal-template',
  wire(runtime(repeated, 'exact', 2), shortSelector, selection('extract_short', 'exact', 2), result('extract_short')),
  '@request cnl.render input=$result input=$extract.short');

export { extractCases };
