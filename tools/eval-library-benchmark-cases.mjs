import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { stageCaseFilename, validateContinuity, writeStageCase } from '../libs/evaluation/markdown.mjs';
import { attrFirst, formatSop, parseSop } from '../libs/kernel/src/sop.mjs';

const directory = new URL('../libs/evaluation/cases/', import.meta.url);
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const q = JSON.stringify;
const join = (...parts) => parts.filter(Boolean).join('\n');
const exact = expected => [{ name: 'Authored handoff', mode: 'exact', expected }];
const chain = (name, origin, rows) => rows.map(([stage, input, expected, options = {}], index) => ({
  id: 'benchmark/' + name + '/' + stage,
  family: 'benchmark-continuity', scenario: 'benchmark/' + name, stage, origin,
  step: index + 1, ...(index && { predecessor: 'benchmark/' + name + '/' + rows[index - 1][0] }),
  input, variants: exact(expected), ...options,
}));
const render = (id, source, template) => '@' + id + ' cnl.render input=$' + source + ' input=$' + template;
const reply = (text, result, source, template) =>
  '@reply chat.reply text=' + q(text) + ' result=' + result + ' source=$' + source + ' template=$' + template;

function capital() {
  const path = 'eval/fixtures/property-request-transfer/cases.json';
  const example = JSON.parse(read(path)).find(({ id }) => id === 'capital-direct');
  const syntax = JSON.parse(read('eval/fixtures/property-request-transfer/brainvss.json')).parses[0].sop;
  const original = join('@turn turn.input text=' + q(example.prompt), syntax);
  const goal = '@goal plan.goal source=$x0 property_source=$x2 label="Estonia" relation=capital';
  const method = '@method.graph.capital plan.method operation=graph_lookup relation=capital limit=8 predicate="http://www.wikidata.org/prop/direct/P36" subject_namespace="http://www.wikidata.org/entity/"';
  const step = '@step plan.step goal=$goal method=$method.graph.capital operation=graph_lookup label="Estonia" relation=capital limit=8 predicate="http://www.wikidata.org/prop/direct/P36" subject_namespace="http://www.wikidata.org/entity/"';
  const call = '@call tool.graph_lookup input=$step';
  const edge = '@edge kb.edge subject="http://www.wikidata.org/entity/Q191" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q1770" source=fixture source_id="fixture:estonia-capital"';
  const aliases = join(
    '@estonia kb.label term="http://www.wikidata.org/entity/Q191" text="Estonia" source=fixture source_id="fixture:estonia"',
    '@tallinn kb.label term="http://www.wikidata.org/entity/Q1770" text="Tallinn" source=fixture source_id="fixture:tallinn"',
  );
  const result = '@result tool.result step=$step status=found label="Estonia" relation=capital evidence=$edge term="http://www.wikidata.org/entity/Q1770" value="Tallinn"';
  const statement = '@statement cnl.property_statement result=$result attribute="capital" entity="Estonia" value="Tallinn"';
  const message = render('message', 'statement', 'template.property_statement');
  const template = '@template.property_statement cnl.template status=found scope=property_statement pattern="The {attribute} of {entity} is {value}."';
  return chain('estonia-capital', path + '#capital-direct; source case index 1, user turn 1', [
    ['syntax_to_plan', original, goal],
    ['plan_refinement', join(original, goal), step],
    ['plan_to_tool', join(original, goal, method, step), call],
    ['tool_execution', join(original, goal, method, step, call), join(edge, result), { context: join(edge, aliases) }],
    ['result_to_reply', join(original, goal, method, step, edge, result), join(statement, message)],
    ['realization', join(original, goal, method, step, edge, result, statement, message, template),
      reply('The capital of Estonia is Tallinn.', 'found', 'statement', 'template.property_statement')],
  ]);
}

function arithmetic() {
  const path = 'eval/cases/math-utility/chat.md';
  const text = /^3: (.+)$/mu.exec(read(path))[1];
  const original = join(read('knowledge/preferences/defaults/expression-grammar.sop').trim(), '@turn turn.input text=' + q(text),
    '@query syntax.clause form=interrogative verb="is"',
    '@expression ground.expression turn=$turn source=$query input=$expression.english text="(12+8)*3-4" presentation=plain');
  const node = (id, op, left, right) => '@' + id + ' plan.arithmetic_node op=' + op + (right
    ? ' left=$' + left + ' right=$' + right : ' literal=' + q(left));
  // Independently author the precedence tree and the numeric value at each node.
  const numbers = [['a', '12'], ['b', '8'], ['c', '3'], ['d', '4']];
  const operations = [['sum', 'add', 'a', 'b', 20], ['product', 'multiply', 'sum', 'c', 60],
    ['answer', 'subtract', 'product', 'd', 56]];
  const nodes = join(...numbers.map(([id, text]) => node(id, 'literal', text)),
    ...operations.map(([id, op, left, right]) => node(id, op, left, right)));
  const goal = '@goal plan.arithmetic_goal source=$expression root=$answer presentation=plain';
  const plan = '@step plan.arithmetic_step goal=$goal root=$answer presentation=plain';
  const formula = join(original, nodes, goal, plan);
  const ids = [...numbers, ...operations].map(([id]) => id);
  const root = id => id === 'answer' ? ' root=true' : '';
  const values = join(...ids.map(id => '@value.' + id + ' tool.arithmetic_value status=pending' + root(id)));
  const calls = join(...numbers.map(([id, text]) => '@call.' + id + ' tool.arithmetic op=literal literal=' + q(text) + ' output=$value.' + id),
    ...operations.map(([id, op, left, right]) => '@call.' + id + ' tool.arithmetic op=' + op + ' input=$value.' + left
      + ' input=$value.' + right + ' output=$value.' + id + root(id)));
  const results = join(...[...numbers.map(([id, text]) => [id, Number(text)]), ...operations.map(([id, , , , value]) => [id, value])]
    .map(([id, value]) => '@value.' + id + ' tool.arithmetic_value status=found source=$call.' + id
      + ' value=' + q(String(value)) + ' numerator=' + value + ' denominator=1' + root(id)));
  const message = render('message', 'value.answer', 'arithmetic.answer');
  const template = '@arithmetic.answer cnl.template scope=arithmetic status=found pattern="{value}"';
  return chain('workshop-budget-arithmetic', path + '#turn-3; fixed benchmark', [
    ['plan_refinement', join(original, nodes, goal), plan],
    ['plan_to_tool', formula, join(values, calls)],
    ['tool_execution', join(formula, values, calls), results],
    ['result_to_reply', join(formula, calls, results), message],
    ['realization', join(formula, calls, results, message, template), reply('56', 'found', 'value.answer', 'arithmetic.answer')],
  ]);
}

function editing() {
  const path = 'eval/fixtures/register-edit/cases.json';
  const example = JSON.parse(read(path)).find(({ id }) => id === 'expand-possessive');
  const start = example.prompt.indexOf(example.source);
  const original = join(
    '@turn turn.input text=' + q(example.prompt),
    '@clause syntax.clause form=imperative verb="Expand"',
    '@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=' + (start - 2)
      + ' start=' + start + ' end=' + example.prompt.length + ' text=' + q(example.source),
  );
  const goal = '@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions';
  const defaults = parseSop(read('knowledge/preferences/defaults/edit.sop'));
  const inventory = defaults.filter(wire => ['edit.expansion', 'edit.prose'].includes(wire.id)
    || wire.type === 'tool.edit_rule' && attrFirst(wire, 'family') === 'contraction');
  const context = formatSop(inventory);
  const ids = inventory.filter(wire => wire.type === 'tool.edit_rule').map(wire => wire.id).sort();
  const rules = ids.map(id => ' rule=$' + id).join('');
  const step = '@step plan.edit_step goal=$goal passage=$passage method=$edit.expansion policy=$edit.prose claim=literal_edit' + rules;
  const call = '@call tool.edit_scan plan=$step passage=$passage policy=$edit.prose' + rules
    + ' input=$step input=$passage input=$edit.prose' + ids.map(id => ' input=$' + id).join('');
  const spans = [['didnt', "didn't", 'did not'], ['i_have', "I've", 'I have']].map(([rule, before, after], i) => {
    const offset = example.source.indexOf(before);
    return '@span.' + i + ' tool.edit_span passage=$passage rule=$edit.rule.' + rule
      + ' start=' + offset + ' end=' + (offset + before.length) + ' original=' + q(before) + ' replacement=' + q(after);
  });
  const result = '@result tool.edit_result plan=$step passage=$passage status=changed span=$span.0 span=$span.1 text=' + q(example.answers[0]);
  const message = render('message', 'result', 'edit.changed');
  const template = '@edit.changed cnl.template scope=edit status=edit_changed pattern="{text}"';
  const premise = join(original, goal);
  const prepared = join(premise, context, step);
  return chain('possessive-preserving-expansion', path + '#expand-possessive; source case index 3, user turn 1', [
    ['plan_refinement', premise, step],
    ['plan_to_tool', prepared, call],
    ['tool_execution', join(prepared, call), join(...spans, result)],
    ['result_to_reply', join(prepared, ...spans, result), message],
    ['realization', join(prepared, ...spans, result, message, template),
      reply(example.answers[0], 'edit_changed', 'result', 'edit.changed')],
  ]);
}

export function benchmarkCases() {
  const fixtures = [...capital(), ...arithmetic(), ...editing()];
  validateContinuity(fixtures);
  return fixtures;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fixtures = benchmarkCases();
  for (const fixture of fixtures) {
    const stageDirectory = new URL(fixture.stage + '/', directory);
    mkdirSync(stageDirectory, { recursive: true });
    writeFileSync(new URL(encodeURIComponent(stageCaseFilename(fixture.id)), stageDirectory), writeStageCase(fixture));
  }
  console.log('Wrote ' + fixtures.length + ' benchmark continuity cases');
}
