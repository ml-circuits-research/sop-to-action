import { parseSop, formatSop } from '../../../kernel/src/sop.mjs';
import { loadLegacyStageCase } from '../../../evaluation/legacy-fixture.mjs';

const cases = [];

const arithmetic = loadLegacyStageCase('plan_to_tool/arithmetic-dependency-lowering/ordered-producers-and-single-root');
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
    cases.push({
      id: 'plan_to_tool/reduction-topology/' + shape + '/' + kind, stage: 'plan_to_tool', family: 'reduction-topology',
      origin: 'synthetic:ordered arithmetic dependency graph',
      context: formatSop(scaffold),
      input: [...named, ...goals].join('\n'),
      variants: [{ name: 'Dependency-preserving lowering', mode: 'exact', expected }],
    });
  }
}

export { cases };
