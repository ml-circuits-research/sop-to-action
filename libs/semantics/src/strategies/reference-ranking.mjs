import { readFileSync } from 'node:fs';
import { parseWireStages } from '../../../kernel/src/wire-stages.mjs';

const name = 'syntax_to_semantics';
const stages = parseWireStages(readFileSync(new URL(
  '../../../../knowledge/stages/program.sop', import.meta.url,
), 'utf8'));
const { ruleWorlds, contextWorlds } = stages.get(name);

function referenceRanking(id, preset) {
  return {
    [name]: {
      id,
      program: {
        [name]: {
          ruleWorlds: [...ruleWorlds, 'syntax-to-semantics/reference-ranking.sop'],
          ...(preset && { contextWorlds: [...contextWorlds, preset] }),
        },
      },
    },
  };
}

export const referenceRankingStrategies = referenceRanking('semantics.reference-ranking');
export const localFirstReferenceStrategies = referenceRanking(
  'semantics.reference-ranking.local-first',
  'preferences/opt-in/reference-local-first.sop',
);
