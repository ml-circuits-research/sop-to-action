import { createStageRunner } from '../../../evaluation/runner.mjs';
import { loadStageCases } from '../../../evaluation/markdown.mjs';
import { attrFirst, formatSop } from '../../../kernel/src/sop.mjs';

const families = new Set(['criterion-graph-outcome', 'pair-found', 'pair-missing', 'pair-ambiguous', 'pair-unavailable']);
const fixtures = loadStageCases().filter(fixture => fixture.stage === 'result_to_reply' && families.has(fixture.family));
const runner = createStageRunner();
const statusWording = new Map([
  ['missing', 'I could not find a result in the available sources.'],
  ['ambiguous', 'I found more than one match. Which one did you mean?'],
  ['unavailable', 'I could not access the sources for this result.'],
]);
const cases = [];

for (const fixture of fixtures) {
  const selection = runner.run(fixture, { captureExecution: true });
  const comparison = selection.execution.outputs.find(wire => wire.type === 'cnl.comparison');
  const wiring = selection.execution.wires;
  const wired = new Map(wiring.map(wire => [wire.id, wire]));
  const pair = wired.get(attrFirst(comparison, 'pair'));
  const sides = ['left', 'right'].map(side => {
    const result = wired.get(attrFirst(comparison, side + '_result'));
    const status = attrFirst(result, 'status');
    const label = attrFirst(result, 'label');
    const value = status === 'found' ? attrFirst(result, 'value') : statusWording.get(status);
    const linked = result?.type === 'tool.result' && attrFirst(result, 'step') === attrFirst(pair, side)
      && label === attrFirst(comparison, side + '_label') && status === attrFirst(comparison, side + '_status')
      && (status !== 'found' || value === attrFirst(comparison, side + '_value'));
    return { linked, status, label, value };
  });
  const rendering = runner.run({
    id: 'comparison-transfer/' + fixture.id, stage: 'realization', input: formatSop(wiring), expected: '@reply chat.reply',
  }, { captureExecution: true });
  const reply = rendering.execution.outputs[0];
  const text = attrFirst(reply, 'text');
  const linked = pair?.type === 'plan.pair' && attrFirst(reply, 'source') === comparison.id
    && attrFirst(reply, 'result') === attrFirst(comparison, 'status') && sides.every(side => side.linked);
  const criterion = attrFirst(comparison, 'criterion');
  const incomplete = attrFirst(comparison, 'status') === 'incomplete';
  const wanted = [criterion ? 'I could not complete the ' + criterion + ' comparison.' : 'I could not complete the comparison.',
    ...sides.map(({ label, value }) => label + ': ' + value)].join('\n');
  cases.push({
    id: fixture.id, incomplete, linked, outcome: attrFirst(comparison, 'outcome'),
    roles: sides.map(({ status, label, value }) => ({ status, label, value })),
    correctPartialWording: incomplete ? linked && wanted === text : null, text,
  });
}

console.log(JSON.stringify({
  total: cases.length,
  linked: cases.filter(row => row.linked).length,
  incomplete: cases.filter(row => row.incomplete).length,
  correctPartialWording: cases.filter(row => row.correctPartialWording).length,
  cases,
}, null, 2));
