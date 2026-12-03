import { attrFirst, formatSop, parseSop, readVal, writeVal } from '../../../src/core/sop.mjs';
import { cases } from '../../stages/cases.mjs';
import { runStageCase } from '../../stages/run.mjs';

function relabel(wires, names) {
  return wires.map(wire => ({
    id: names.get(wire.id) ?? wire.id, type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).map(([key, tokens]) => {
      const relabeled = tokens.map(token => {
        const value = readVal(token);
        return value.kind === 'ref' && names.has(value.v) ? writeVal(names.get(value.v), 'ref') : token;
      });
      // These two slots store reference sets in the collector's ID order.
      // The bijection changes that order without changing any membership.
      if (wire.type === 'sem.surface_relation' && (key === 'path' || key === 'edge_path')) {
        relabeled.sort((a, b) => {
          const left = readVal(a).v;
          const right = readVal(b).v;
          return left < right ? -1 : left > right ? 1 : 0;
        });
      }
      return [key, relabeled];
    })),
  }));
}

function crossOccurrence(wires) {
  const byId = new Map(wires.map(wire => [wire.id, wire]));
  for (const span of wires.filter(wire => wire.type === 'turn.lexical_span')) {
    const owner = byId.get(attrFirst(span, 'source'));
    if (owner?.type !== 'syntax.nominal') continue;
    const other = wires.find(wire => wire.type === owner.type && wire.id !== owner.id);
    if (other) return wires.map(wire => wire.id === span.id
      ? { ...wire, attrs: { ...wire.attrs, source: [writeVal(other.id, 'ref')] } } : wire);
  }
}

const results = [];
for (const fixture of cases.filter(row => row.stage === 'syntax_to_semantics')) {
  const input = parseSop(fixture.input);
  const expected = parseSop(fixture.expected);
  const syntaxIds = input.filter(wire => wire.type.startsWith('syntax.')).map(wire => wire.id);
  const names = new Map(syntaxIds.map((id, i) => [id, 'renamed.syntax.' + (syntaxIds.length - i)]));
  const replacementIds = new Set(names.values());
  if ([...input, ...expected].some(wire => replacementIds.has(wire.id))
      || expected.some(wire => names.has(wire.id))) throw Error('Fixture address collision ' + fixture.id);
  const changed = crossOccurrence(input);
  const run = (wires, gold = expected) => {
    const check = runStageCase({ ...fixture, input: formatSop(wires), expected: formatSop(gold) });
    if (check.status !== 'quiescent') throw Error(check.error ?? fixture.id);
    return check.passed;
  };
  results.push({ id: fixture.id, expectsOutputs: expected.length > 0, baseline: run(input),
    renamed: run(relabel(input, names), relabel(expected, names)),
    reordered: run([...input].reverse()), both: run(relabel(input, names).reverse(), relabel(expected, names)),
    crossedOccurrence: changed ? run(changed) : null });
}
const summary = {};
for (const name of ['baseline', 'renamed', 'reordered', 'both', 'crossedOccurrence']) {
  const scored = results.filter(row => row[name] !== null);
  summary[name] = { total: scored.length, preserved: scored.filter(row => row[name]).length,
    positiveGold: scored.filter(row => row.expectsOutputs).length,
    positiveGoldPreserved: scored.filter(row => row.expectsOutputs && row[name]).length };
}
console.log(JSON.stringify({ summary, results }, null, 2));
if (['baseline', 'renamed', 'reordered', 'both'].some(mode => summary[mode].preserved !== summary[mode].total)) process.exitCode = 1;
