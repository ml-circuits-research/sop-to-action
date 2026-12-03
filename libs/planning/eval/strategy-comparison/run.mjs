import { compareStageStrategies } from '../../../evaluation/compare-strategies.mjs';
import { loadStageCases } from '../../../evaluation/markdown.mjs';

const fixtures = loadStageCases().filter(fixture => fixture.stage === 'plan_refinement');
const challenger = { plan_refinement: { id: 'planning.graph-method',
  program: { plan_refinement: { ruleWorlds: ['strategy-fixtures/graph-method.sop'] } } } };
console.log(JSON.stringify(compareStageStrategies(fixtures, {}, challenger), null, 2));
