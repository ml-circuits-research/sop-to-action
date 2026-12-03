import { readFileSync } from 'node:fs';
import { parseWireStages } from '../../../kernel/src/wire-stages.mjs';

const stages = parseWireStages(readFileSync(new URL(
  '../../../../knowledge/stages/program.sop', import.meta.url,
), 'utf8'));

function createExperiment(id, { reader, composition }) {
  const recognition = [
    ...(reader ? ['discourse/recognition.sop'] : []),
    ...(composition ? ['discourse/composition.sop'] : []),
  ];
  const lexicon = [
    'preferences/defaults/discourse-act.sop',
    ...(composition ? ['preferences/defaults/discourse-composition.sop'] : []),
  ];
  const methods = ['preferences/defaults/discourse-method.sop'];
  const worlds = [
    ['syntax_to_semantics', [...recognition, 'syntax-to-semantics/discourse-act.sop'], lexicon],
    ['syntax_to_plan', [...recognition, 'syntax-to-plan/discourse-act.sop'], lexicon],
    ['plan_refinement', ['plan-refinement/discourse-act.sop'], methods],
    ['plan_to_tool', ['plan-to-tool/discourse-act.sop'], methods],
    ['result_to_reply', ['result-to-reply/discourse-act.sop'], methods],
  ];
  return Object.fromEntries(worlds.map(([name, ruleWorlds, contextWorlds]) => {
    const stage = stages.get(name);
    return [name, { id, program: { [name]: {
      ruleWorlds: [...ruleWorlds, ...stage.ruleWorlds],
      contextWorlds: [...contextWorlds, ...stage.contextWorlds],
    } } }];
  }));
}

export const discoursePrimaryStrategies = createExperiment(
  'discourse.reader-and-exact-lexeme', { reader: true, composition: false },
);
export const discourseCompositionStrategies = createExperiment(
  'discourse.source-composition', { reader: false, composition: true },
);
export const discourseCompositeStrategies = createExperiment(
  'discourse.composite-experiment', { reader: true, composition: true },
);
