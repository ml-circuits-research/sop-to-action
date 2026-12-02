export const sourceExcerptCases = [];

function add(stage, name, input, expected, absent) {
  const family = 'source-excerpt';
  sourceExcerptCases.push({
    id: [stage, family, name].join('/'), stage, family,
    input: input.flat().join('\n'), expected: [expected].flat().join('\n'), ...(absent && { absent }),
  });
}

const label = 'the Alder Canal';
const alternate = 'Alder Canal';
const exactText = 'The canal opened in 1842. The lock uses an oak gate. Barges still pass in summer.';
const alternateText = 'The canal crosses the low marsh. The towpath extends six miles. The banks flood in winter.';
const shortText = 'The canal crosses the low marsh. The canal crosses the low marsh. A partially recorded note';
const q = JSON.stringify;

const origin = [
  '@turn turn.input text="Write a two-sentence description of the Alder Canal."',
  '@clause syntax.clause form=imperative verb="Write" complement=$object',
  '@object syntax.nominal head="description" dependent="a" dependent="two" dependent="sentence"',
  '@subject syntax.nominal head="Canal" dependent="the" dependent="Alder"',
  '@goal plan.artifact_goal artifact=description source=$clause object=$object',
  '@subject_binding plan.description_subject goal=$goal source=$subject label=' + q(label),
  '@bound plan.output_bound goal=$goal source=$object unit=sentence min=2 max=2',
  '@method.lookup plan.method operation=lookup limit=8',
];

function step(id, title) {
  return '@' + id + ' plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8'
    + ' bound=$bound subject=$subject_binding label=' + q(title);
}

const steps = [
  step('exact', label), step('fallback', alternate),
  '@alternative plan.label_alternative goal=$goal nominal=$subject article="the" label=' + q(alternate),
  '@choice plan.label_choice alternative=$alternative exact=$exact fallback=$fallback',
];

function record(id, title, value) {
  return '@' + id + ' kb.record source=fixture source_id=' + q(id)
    + ' relation=description label=' + q(title) + ' value=' + q(value);
}

function result(number, status, value, evidence = [], title = number === 'exact' ? label : alternate) {
  return '@lookup.' + number + ' tool.result step=$' + number + ' status=' + status
    + ' relation=description label=' + q(title) + (value ? ' value=' + q(value) : '')
    + evidence.map((id) => ' evidence=$' + id).join('');
}

const render = (source, template) => '@render cnl.render input=$' + source + ' input=$' + template;
const exactRecord = record('source.exact', label, exactText);
const alternateRecord = record('source.alternate', alternate, alternateText);
const exactFound = result('exact', 'found', exactText, ['source.exact']);
const alternateFound = result('fallback', 'found', alternateText, ['source.alternate']);
const missing = result('exact', 'missing');

function found(source, lookup, fullText) {
  const [first, second] = fullText.match(/[^.]+\./gu).map((sentence) => sentence.trim());
  const next = fullText.indexOf(second, first.length);
  const span = (id, offset, content) => '@' + id + ' cnl.source_span source=$' + source + ' start=' + offset
    + ' end=' + (offset + content.length) + ' text=' + q(content);
  return [
    span('span.first', 0, first), span('span.second', next, second),
    '@excerpt cnl.excerpt_result lookup=$' + lookup + ' source=$' + source
      + ' bound=$bound status=excerpt_found span=$span.first span=$span.second text=' + q(first + ' ' + second),
  ];
}

add('result_to_reply', 'single-verified-literal',
  [origin, step('exact', label), exactRecord, exactFound], found('source.exact', 'lookup.exact', exactText));
add('result_to_reply', 'exact-title-first', [origin, steps, exactRecord, alternateRecord, exactFound, alternateFound],
  found('source.exact', 'lookup.exact', exactText));
add('result_to_reply', 'alternate-after-exact-miss', [origin, steps, alternateRecord, missing, alternateFound],
  found('source.alternate', 'lookup.fallback', alternateText));
add('result_to_reply', 'exact-ambiguity-suppresses-alternate',
  [origin, steps, alternateRecord, result('exact', 'ambiguous'), alternateFound],
  render('lookup.exact', 'template.ambiguity'));
add('result_to_reply', 'exact-unavailable-suppresses-alternate',
  [origin, steps, alternateRecord, result('exact', 'unavailable'), alternateFound],
  render('lookup.exact', 'template.unavailable'));
add('result_to_reply', 'alternate-same-text-from-wrong-label',
  [origin, steps, record('source.alternate', 'Alder Dam', alternateText), missing, alternateFound],
  render('lookup.fallback', 'excerpt.invalid'));
add('result_to_reply', 'found-with-no-source-never-prints-unchecked-value',
  [origin, steps, result('exact', 'found', exactText)],
  render('lookup.exact', 'excerpt.invalid'));
add('result_to_reply', 'duplicate-matching-evidence-does-not-authorize-a-source',
  [origin, steps, exactRecord, record('source.copy', label, exactText),
    result('exact', 'found', exactText, ['source.exact', 'source.copy'])],
  render('lookup.exact', 'excerpt.invalid'));

const shortRecord = record('source.exact', label, shortText);
const shortResult = result('exact', 'found', shortText, ['source.exact']);
const shortExcerpt = '@excerpt cnl.excerpt_result lookup=$lookup.exact source=$source.exact bound=$bound status=excerpt_short';
add('result_to_reply', 'duplicate-and-clipped-source-is-short',
  [origin, steps, shortRecord, shortResult], shortExcerpt, { excerpt: ['span', 'text'] });

const shortTemplate = '@excerpt.short cnl.template scope=excerpt status=excerpt_short pattern="The source has too few complete, distinct sentences for the requested length."';
const exactTemplate = '@excerpt.found cnl.template scope=excerpt status=excerpt_found pattern="{text}"';
const exactExcerpt = found('source.exact', 'lookup.exact', exactText);
add('realization', 'verified-reply-uses-excerpt-reference',
  [origin, steps, exactRecord, exactFound, exactExcerpt, exactTemplate],
  '@answer chat.reply result=excerpt_found source=$excerpt template=$excerpt.found text="The canal opened in 1842. The lock uses an oak gate."');
add('realization', 'short-excerpt-refusal-uses-excerpt-reference',
  [origin, steps, shortRecord, shortResult, shortExcerpt, shortTemplate],
  '@answer chat.reply result=excerpt_short source=$excerpt template=$excerpt.short text="The source has too few complete, distinct sentences for the requested length."');
