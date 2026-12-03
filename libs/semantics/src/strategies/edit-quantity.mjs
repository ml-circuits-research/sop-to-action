import { readFileSync } from 'node:fs';
import { parseWireStages } from '../../../kernel/src/wire-stages.mjs';

const name = 'syntax_to_semantics';
const stages = parseWireStages(readFileSync(new URL(
  '../../../../knowledge/stages/program.sop', import.meta.url,
), 'utf8'));
const { ruleWorlds, contextWorlds } = stages.get(name);

function quantityStrategy(id, additionalPolicies = [], additionalRules = []) {
  return {
    [name]: {
      id,
      program: {
        [name]: {
          ruleWorlds: [...ruleWorlds, 'syntax-to-semantics/edit-quantity.sop', ...additionalRules],
          contextWorlds: [...new Set([...contextWorlds,
            'preferences/defaults/edit-quantity.sop',
            'preferences/defaults/edit-concision.sop',
            'preferences/defaults/supplied-nominal.sop',
            ...additionalPolicies,
          ])],
        },
      },
    },
  };
}

export const editQuantityStrategies = quantityStrategy('semantics.supplied-edit-quantity');
export const editQuantityMultiaxisStrategies = quantityStrategy(
  'semantics.supplied-edit-quantity-multiaxis',
  ['preferences/defaults/edit-quantity-multiaxis.sop'],
);

export const editQuantitySetStrategies = quantityStrategy(
  'semantics.supplied-edit-quantity-set',
  ['preferences/defaults/edit-quantity-multiaxis.sop', 'preferences/defaults/edit-quantity-set.sop'],
  ['syntax-to-semantics/edit-quantity-set.sop'],
);

export const editQuantityConflictStrategies = quantityStrategy(
  'semantics.supplied-edit-quantity-conflict',
  ['preferences/defaults/edit-quantity-multiaxis.sop', 'preferences/defaults/edit-quantity-set.sop'],
  ['syntax-to-semantics/edit-quantity-set.sop', 'syntax-to-semantics/edit-quantity-conflict.sop'],
);
