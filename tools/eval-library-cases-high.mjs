import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { cases } from '../eval/stages/cases.mjs';
import { attrFirst, parseSop, formatSop } from '../src/core/sop.mjs';
import { stageCaseFilename, writeStageCase } from '../libs/evaluation/markdown.mjs';

const stages = new Set(['syntax_to_semantics', 'syntax_to_plan', 'plan_refinement',
  'plan_to_tool', 'tool_execution', 'result_to_reply', 'realization']);
const root = new URL('../libs/evaluation/cases/', import.meta.url);
const authored = new Map();
for (const name of readdirSync(new URL('../eval/stages/', import.meta.url)).filter(file => file.endsWith('-cases.mjs'))) {
  const module = await import(new URL('../eval/stages/' + name, import.meta.url));
  for (const value of Object.values(module)) {
    if (Array.isArray(value)) for (const fixture of value) if (fixture?.id) authored.set(fixture.id, name);
  }
}
function write(fixture) {
  const directory = new URL(fixture.stage + '/', root);
  mkdirSync(directory, { recursive: true });
  writeFileSync(new URL(encodeURIComponent(stageCaseFilename(fixture.id)), directory), writeStageCase(fixture));
}

for (const fixture of cases.filter(fixture => stages.has(fixture.stage))) {
  const wires = parseSop(fixture.input);
  const context = wires.filter(wire => wire.type.startsWith('session.') || wire.type === 'turn.context'
    || wire.type.endsWith('_policy') || wire.type.endsWith('.policy') || ['graph.value_class', 'cnl.template'].includes(wire.type));
  const separated = context.length ? {
    context: formatSop(context), input: formatSop(wires.filter(wire => !context.includes(wire))),
    inputOrder: wires.map(wire => wire.id),
  } : {};
  const internal = fixture.internal
    ? { variants: [{ name: 'Expected output', mode: 'pattern', expected: fixture.expected,
      absent: fixture.absent, internal: fixture.internal }] } : {};
  write({ ...fixture, ...separated, ...internal, origin: 'eval/stages/' + (authored.get(fixture.id) ?? 'cases.mjs') + '#' + fixture.id });
}

const relation = cases.find(fixture => fixture.id === 'syntax_to_semantics/directive-relation/direct-complement-keeps-written-owner');
const original = parseSop(relation.input);
const directive = formatSop(parseSop(relation.expected).filter(wire => wire.type === 'sem.supplied_directive'));
const span = (owner, field) => wire => wire.type === 'turn.lexical_span'
  && attrFirst(wire, 'source') === owner && attrFirst(wire, 'field') === field;
const byId = id => wire => wire.id === id;
const remove = choose => wires => wires.filter(wire => !choose(wire));
const change = (choose, attrs) => wires => wires.map(wire =>
  choose(wire) ? { ...wire, attrs: { ...wire.attrs, ...attrs } } : wire);
const duplicate = choose => wires => [...wires, ...wires.filter(choose).map(wire => ({ ...wire, id: wire.id + '.second' }))];
const add = sop => wires => [...wires, ...parseSop(sop)];
const marker = span('edge', 'marker');
const target = span('points', 'head');
const owner = span('report', 'head');

const boundaries = [
  ['missing-marker', remove(marker)],
  ['missing-target-head', remove(target)],
  ['missing-owner-head', remove(owner)],
  ['duplicate-marker-witness', duplicate(marker)],
  ['duplicate-target-witness', duplicate(target)],
  ['duplicate-owner-witness', duplicate(owner)],
  ['literal-marker-disagrees', change(marker, { text: ['"into"'] })],
  ['literal-target-disagrees', change(target, { text: ['"rows"'] })],
  ['negated-relation', change(byId('edge'), { negation: ['"not"'] })],
  ['self-directed-relation', change(byId('edge'), { to: ['$report'] })],
  ['wrong-marker-owner', change(marker, { source: ['$report'] })],
  ['target-outside-header', change(target, { start: ['70'], end: ['76'], last_start: ['70'] })],
  ['marker-outside-header', change(marker, { start: ['70'], end: ['74'], last_start: ['70'] })],
  ['policy-conflict', add('@second.policy sem.directive_relation_policy marker="with" conjunction="and"')],
];
for (const [name, mutate] of boundaries) {
  const { absent, ...base } = relation;
  write({ ...base, id: 'syntax_to_semantics/relation-witness-audit/' + name, family: 'relation-witness-audit',
    origin: 'synthetic:relation custody mutation of ' + relation.id, input: formatSop(mutate(original)), expected: directive });
}
const { absent, ...base } = relation;
write({ ...base, id: 'syntax_to_semantics/relation-witness-audit/preference-removed',
  family: 'relation-witness-audit', origin: 'synthetic:declared relation preference removed',
  withoutDefaults: [...relation.withoutDefaults, 'directive.relation.with'], expected: directive });

const arithmetic = cases.find(fixture => fixture.id === 'plan_to_tool/arithmetic-dependency-lowering/ordered-producers-and-single-root');
const scaffold = parseSop(arithmetic.input).filter(wire =>
  !['plan.arithmetic_node', 'plan.arithmetic_goal', 'plan.arithmetic_step'].includes(wire.type));
const lit = (id, literal) => ({ id, literal });
const op = (id, left, right) => ({ id, left, right });
const shapes = [
  ['binary', [lit('a', '12'), lit('b', '3'), op('root', 'a', 'b')], ['root']],
  ['left-chain', [lit('a', '12'), lit('b', '3'), lit('c', '7'), op('mid', 'a', 'b'), op('root', 'mid', 'c')], ['root']],
  ['right-chain', [lit('a', '12'), lit('b', '3'), lit('c', '7'), op('mid', 'b', 'c'), op('root', 'a', 'mid')], ['root']],
  ['balanced', [lit('a', '12'), lit('b', '3'), lit('c', '7'), lit('d', '2'),
    op('left', 'a', 'b'), op('right', 'c', 'd'), op('root', 'left', 'right')], ['root']],
  ['shared-leaf', [lit('a', '12'), lit('b', '3'), lit('c', '7'),
    op('left', 'a', 'b'), op('right', 'b', 'c'), op('root', 'left', 'right')], ['root']],
  ['shared-producer', [lit('a', '12'), lit('b', '3'), lit('c', '7'), op('leaf', 'a', 'b'),
    op('left', 'leaf', 'c'), op('root', 'left', 'leaf')], ['root']],
  ['two-independent-roots', [lit('a', '12'), lit('b', '3'), lit('c', '7'), lit('d', '2'),
    op('left', 'a', 'b'), op('right', 'c', 'd')], ['left', 'right']],
  ['two-roots-with-shared-input', [lit('a', '12'), lit('b', '3'), lit('c', '7'),
    op('left', 'a', 'b'), op('right', 'b', 'c')], ['left', 'right']],
  ['unselected-branch', [lit('a', '12'), lit('b', '3'), lit('c', '7'), lit('d', '2'),
    op('root', 'a', 'b'), op('unused', 'c', 'd')], ['root']],
  ['reversed-registration', [op('root', 'a', 'middle'), op('middle', 'b', 'c'),
    lit('c', '7'), lit('b', '3'), lit('a', '12')], ['root']],
];

for (const [shape, nodes, roots] of shapes) {
  for (const kind of ['add', 'subtract', 'multiply', 'divide']) {
    const named = nodes.map(({ id, literal, left, right }) => '@' + id + ' plan.arithmetic_node '
      + (literal !== undefined ? 'op=literal literal=' + JSON.stringify(literal) : 'op=' + kind + ' left=$' + left + ' right=$' + right));
    const goals = roots.flatMap((id, index) => [
      '@goal' + index + ' plan.arithmetic_goal root=$' + id + ' presentation=bare source=$expr',
      '@step' + index + ' plan.arithmetic_step goal=$goal' + index + ' root=$' + id + ' presentation=bare',
    ]);
    const expected = nodes.flatMap(({ id, literal, left, right }) => {
      const rootMarker = roots.includes(id) ? ' root=true' : '';
      const operation = literal !== undefined ? 'op=literal literal=' + JSON.stringify(literal)
        : 'op=' + kind + ' input=$v.' + left + ' input=$v.' + right + rootMarker;
      return ['@v.' + id + ' tool.arithmetic_value status=pending' + rootMarker,
        '@call.' + id + ' tool.arithmetic ' + operation + ' output=$v.' + id];
    }).join('\n');
    write({
      id: 'plan_to_tool/reduction-topology/' + shape + '/' + kind, stage: 'plan_to_tool', family: 'reduction-topology',
      origin: 'synthetic:ordered arithmetic dependency graph',
      context: formatSop(scaffold),
      input: [...named, ...goals].join('\n'),
      variants: [{ name: 'Dependency-preserving lowering', mode: 'exact', expected }],
    });
  }
}

write({
  id: 'plan_refinement/strategy-equivalence/closed-capital-goal',
  stage: 'plan_refinement',
  family: 'strategy-equivalence',
  resultPolicy: 'constraints',
  required: '@bound plan.step goal=$goal relation=capital label="Finland"',
  forbidden: '@wrong plan.step goal=$goal relation=population',
  signals: [
    { name: 'Direct capital predicate', expected: '@direct plan.step goal=$goal predicate="http://www.wikidata.org/prop/direct/P36"' },
    { name: 'Index lookup preference', expected: '@indexed plan.step goal=$goal method=$method.lookup' },
  ],
  origin: 'synthetic:closed goal independently permitting the declared index and graph methods',
  input: [
    '@question syntax.clause form=interrogative verb="is"',
    '@goal plan.goal source=$question relation=capital label="Finland"',
  ].join('\n'),
  variants: [
    { name: 'Index lookup', mode: 'exact', expected:
      '@step plan.step goal=$goal method=$method.lookup operation=lookup relation=capital label="Finland" limit=8' },
    { name: 'Direct graph lookup', mode: 'exact', expected:
      '@step plan.step goal=$goal method=$method.graph.capital operation=graph_lookup relation=capital label="Finland" predicate="http://www.wikidata.org/prop/direct/P36" subject_namespace="http://www.wikidata.org/entity/" limit=8' },
  ],
});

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
    write({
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
