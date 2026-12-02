import { qualifiedReading } from './description-cases.mjs';

const wire = (...lines) => lines.flat().join('\n');
const quote = JSON.stringify;
const labelCases = [];

function example(stage, family, name, input, expected, options = {}) {
  labelCases.push({ id: [stage, family, name].join('/'), stage, family, input, expected, ...options });
}

const turn = (text) => '@turn turn.input text=' + quote(text);
const target = '@target syntax.nominal dependent="the" dependent="water" head="cycle"';
const wh = '@wh syntax.nominal head="What"';
const clause = (subject, complement) =>
  '@question syntax.clause form=interrogative verb="is" subject=$' + subject + ' complement=$' + complement;
const goalFor = (label) => '@goal plan.goal source=$question relation=description label=' + quote(label);
const goal = goalFor('the water cycle');
const definition = (label) => '@goal plan.goal source=$question relation=kind_definition label=' + quote(label);
const alternate = '@alternative plan.label_alternative goal=$goal nominal=$target article="the" label="water cycle"';

for (const [name, subject, complement] of [
  ['target-as-subject', 'target', 'wh'],
  ['target-as-complement', 'wh', 'target'],
]) {
  example('syntax_to_plan', 'article-label-grounding', name,
    wire(turn('What is the water cycle?'), clause(subject, complement), wh, target),
    wire(goal, alternate));
}
example('syntax_to_plan', 'article-label-grounding', 'literal-quotation',
  wire(turn('What is "the water cycle"?'), clause('target', 'wh'), wh, target), goal);
example('syntax_to_plan', 'article-label-grounding', 'article-bearing-title',
  wire(turn('Who are The Who?'),
    '@question syntax.clause form=interrogative verb="are" subject=$target complement=$wh',
    '@wh syntax.nominal head="Who"', '@target syntax.nominal dependent="The" head="Who"'),
  goalFor('The Who'));

example('syntax_to_plan', 'article-label-grounding', 'imperative-with-explicit-target',
  wire(turn('Describe the water cycle.'), '@question syntax.clause form=imperative verb="Describe" complement=$target', target),
  wire(goal, alternate));
example('syntax_to_plan', 'article-label-grounding', 'definition-target-keeps-own-article',
  wire(turn('Give a definition of the water cycle.'), '@question syntax.clause form=imperative verb="Give" complement=$wrapper',
    '@wrapper syntax.nominal head="definition" dependent="a"', target,
    '@subject syntax.relation marker="of" from=$wrapper to=$target'),
  wire(definition('the water cycle'), alternate));
example('syntax_to_plan', 'article-label-grounding', 'definition-wrapper-cannot-supply-article',
  wire(turn('Give a definition of water cycle.'), '@question syntax.clause form=imperative verb="Give" complement=$wrapper',
    '@wrapper syntax.nominal head="definition" dependent="a"', '@target syntax.nominal dependent="water" head="cycle"',
    '@subject syntax.relation marker="of" from=$wrapper to=$target'),
  definition('water cycle'));
const qualifiedText = 'Describe the origin of tides.';
const qualifiedSyntax = wire('@question syntax.clause form=imperative verb="Describe" complement=$target',
  '@target syntax.nominal dependent="the" head="origin"', '@qualifier syntax.nominal head="tides"',
  '@qualification syntax.relation marker="of" from=$target to=$qualifier');
example('syntax_to_plan', 'article-label-grounding', 'qualified-description-keeps-complete-label',
  wire(turn(qualifiedText), qualifiedReading(qualifiedText, qualifiedSyntax, { label: 'the origin of tides',
    governor: 'question', role: 'complement', nominals: ['target', 'qualifier'], relations: ['qualification'] })),
  goalFor('the origin of tides') + ' topic_phrase=$fixture.topic');

for (const [article, head, form] of [['a', 'moon', 'interrogative'], ['an', 'atom', 'imperative']]) {
  const text = (form === 'interrogative' ? 'What is ' : 'Describe ') + article + ' ' + head;
  const syntax = form === 'interrogative' ? wire(clause('target', 'wh'), wh)
    : '@question syntax.clause form=imperative verb="Describe" complement=$target';
  example('syntax_to_plan', 'article-label-grounding', 'indefinite-' + form + '-retains-literal',
    wire(turn(text), syntax, '@target syntax.nominal dependent=' + quote(article) + ' head=' + quote(head)),
    wire(goalFor(article + ' ' + head),
      '@alternative plan.label_alternative goal=$goal nominal=$target article=' + quote(article) + ' label=' + quote(head)));
}

const observation = (literal, fallback) => wire(
  '@article.identity graph.label_identity_policy namespace="http://www.wikidata.org/entity/" max_chars=256',
  '@identity.query graph.label_identity_query input=$article.identity literal=' + quote(literal) + ' alternate=' + quote(fallback),
  '@identity.result graph.label_identity_result query=$identity.query status=unobserved literal_count=0 alternate_count=0',
);
const base = wire(clause('target', 'wh'), wh, target, goal, alternate);
const step = (id, label) => '@' + id + ' plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 label=' + quote(label);
const exact = step('exact', 'the water cycle');
const candidate = step('candidate', 'water cycle');
const choice = '@choice plan.label_choice alternative=$alternative exact=$exact fallback=$candidate';
example('plan_refinement', 'article-label-refinement', 'distinct-probes-share-original-method',
  wire(base, observation('the water cycle', 'water cycle')), wire(exact, candidate, choice));
example('plan_refinement', 'article-label-refinement', 'competing-candidates-leave-exact-step-only',
  wire(base, '@other plan.label_alternative goal=$goal nominal=$target article="the" label="cycle"'), exact);

const method = '@method.lookup plan.method operation=lookup limit=8';
const plan = wire(base, method, exact, candidate, choice);
const probes = wire('@call.exact tool.lookup input=$exact', '@call.candidate tool.lookup input=$candidate');
const result = (id, probe, label, status, evidence = [], value) =>
  '@' + id + ' tool.result step=$' + probe + ' status=' + status + ' label=' + quote(label) + ' relation=description'
  + evidence.map((item) => ' evidence=$' + item).join('')
  + (value === undefined ? '' : ' value=' + quote(value));
const kb = (id, label, value) => '@' + id + ' kb.record label=' + quote(label)
  + ' relation=description source=fixture source_id=' + quote('row:' + id) + ' value=' + quote(value);
const exactMissing = result('exact.result', 'exact', 'the water cycle', 'missing');
const waterValue = 'Freshwater moves through several processes.';
const fallbackFound = result('candidate.result', 'candidate', 'water cycle', 'found', ['record.water'], waterValue);
const water = kb('record.water', 'Water cycle', waterValue);
example('tool_execution', 'article-normalized-key', 'exact-absence-and-unambiguous-alternate',
  wire(plan, probes), wire(exactMissing, fallbackFound, water),
  { records: water, absent: { 'exact.result': ['evidence', 'value'] } });

// Nine equivalent normalized keys exceed the eight-row evidence limit even
// when every source row reports the same description.
function overflow(firstLabel, secondLabel) {
  const rows = Array.from({ length: 9 }, (_, i) =>
    ['overflow.' + i, i % 2 ? firstLabel : secondLabel, 'One repeated value.']);
  return {
    records: wire(rows.map((row) => kb(...row))),
    retained: rows.slice(0, 8).map((row) => kb(...row)),
    evidence: rows.slice(0, 8).map(([id]) => id),
  };
}
const overflowFallback = overflow('water cycle', 'WATER  CYCLE');
const fallbackAmbiguous = result('candidate.result', 'candidate', 'water cycle', 'ambiguous', overflowFallback.evidence);
example('tool_execution', 'article-normalized-key', 'shared-normalized-key-exceeds-fallback-limit',
  wire(plan, probes), wire(exactMissing, fallbackAmbiguous, overflowFallback.retained),
  { records: overflowFallback.records, absent: { 'candidate.result': ['value'] } });
const overflowExact = overflow('The Water Cycle', 'THE  WATER CYCLE');
const exactAmbiguous = result('exact.result', 'exact', 'the water cycle', 'ambiguous', overflowExact.evidence);
example('tool_execution', 'article-normalized-key', 'shared-normalized-key-exceeds-exact-limit',
  wire(plan, probes), wire(exactAmbiguous, fallbackFound, water, overflowExact.retained),
  { records: wire(overflowExact.records, water), absent: { 'exact.result': ['value'] } });

const render = (selected, template) => '@render cnl.render input=$' + selected + ' input=$template.' + template;
example('result_to_reply', 'article-result-selection', 'select-fallback-with-one-evidence-row',
  wire(plan, exactMissing, fallbackFound, water), render('candidate.result', 'value'));
example('result_to_reply', 'article-result-selection', 'retain-exact-success',
  wire(plan, result('exact.result', 'exact', 'the water cycle', 'found', ['record.literal'], 'Exact title description.'),
    kb('record.literal', 'The Water Cycle', 'Exact title description.'), fallbackFound, water),
  render('exact.result', 'value'));
example('result_to_reply', 'article-result-selection', 'retain-exact-normalized-key-overflow',
  wire(plan, exactAmbiguous, fallbackFound, water, overflowExact.retained), render('exact.result', 'ambiguity'));
example('result_to_reply', 'article-result-selection', 'ambiguous-alternate-leaves-exact-missing',
  wire(plan, exactMissing, fallbackAmbiguous, overflowFallback.retained), render('exact.result', 'missing'));
example('result_to_reply', 'article-result-selection', 'multiple-matching-evidence-rows-leave-exact-missing',
  wire(plan, exactMissing, result('candidate.result', 'candidate', 'water cycle', 'found',
    ['record.water', 'record.copy'], waterValue), water, kb('record.copy', 'WATER CYCLE', waterValue)),
  render('exact.result', 'missing'));
example('result_to_reply', 'article-result-selection', 'retain-unavailable-exact-result',
  wire(plan, result('exact.result', 'exact', 'the water cycle', 'unavailable'),
    result('candidate.result', 'candidate', 'water cycle', 'unavailable')),
  render('exact.result', 'unavailable'));

const kindTarget = '@target syntax.nominal dependent="an" head="isthmus"';
const kindGoal = goalFor('an isthmus');
const kindAlternate = '@alternative plan.label_alternative goal=$goal nominal=$target article="an" label="isthmus"';
const kindBase = wire(clause('target', 'wh'), wh, kindTarget, kindGoal, kindAlternate);
const kindExact = step('exact', 'an isthmus');
const kindCandidate = step('candidate', 'isthmus').replace('relation=description', 'relation=kind_definition');
example('plan_refinement', 'indefinite-kind-probe', 'alternate-queries-kind-relation',
  kindBase, wire(kindExact, kindCandidate, choice));
example('plan_refinement', 'indefinite-kind-probe', 'description-scoped-method-cannot-probe-kinds',
  wire(kindBase, '@scoped.description plan.method operation=lookup relation=description limit=8'),
  kindExact.replace('method=$method.lookup', 'method=$scoped.description'));

const kindPlan = wire(kindBase, method, kindExact, kindCandidate, choice);
const kindExactMissing = result('exact.result', 'exact', 'an isthmus', 'missing');
const kindResult = (status, evidence, value) =>
  result('candidate.result', 'candidate', 'isthmus', status, evidence, value)
    .replace('relation=description', 'relation=kind_definition');
const published = (id, value) =>
  kb(id, 'isthmus', value).replace('relation=description', 'relation=kind_definition');
const gloss = 'A narrow strip of land connecting two larger land areas.';
const firstKind = published('kind.first', gloss);
const secondKind = published('kind.second', gloss);
const kindFound = kindResult('found', ['kind.first'], gloss);
example('tool_execution', 'indefinite-kind-probe', 'untyped-title-cannot-supply-kind',
  wire(kindPlan, probes), wire(kindExactMissing, kindFound, firstKind),
  { records: wire(kb('wiki.instance', 'Isthmus', 'An encyclopedia title.'), firstKind) });
example('result_to_reply', 'indefinite-kind-identity', 'one-class-sense',
  wire(kindPlan, kindExactMissing, kindFound, firstKind), render('candidate.result', 'value'));
example('result_to_reply', 'indefinite-kind-identity', 'equal-glosses-are-ambiguous',
  wire(kindPlan, kindExactMissing, kindResult('found', ['kind.first', 'kind.second'], gloss), firstKind, secondKind),
  render('candidate.result', 'ambiguity'));
example('result_to_reply', 'indefinite-kind-identity', 'distinct-glosses-are-ambiguous',
  wire(kindPlan, kindExactMissing, kindResult('ambiguous', ['kind.first', 'kind.second']),
    firstKind, published('kind.second', 'An unrelated sense.')), render('candidate.result', 'ambiguity'));

export { labelCases };
