import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';

const rules = loadGraphRules(new URL('../../../knowledge/stages/governing-goals/arguments.sop', import.meta.url));
export const governingArgumentType = 'sem.governing_argument';

// Takes the original reader evidence and freshly verified governing facts.
export function projectGoverningArguments(input) {
  const { wires } = runGraphProgram(input, rules, { addressScope: 'governing_arguments' });
  const byId = new Map(wires.map(wire => [wire.id, wire]));
  return [
    ...input.map(wire => byId.get(wire.id)),
    ...wires.filter(wire => wire.type === governingArgumentType),
  ];
}
