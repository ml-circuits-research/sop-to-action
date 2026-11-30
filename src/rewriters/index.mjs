import { opTurnAssimilate } from './assimilate.mjs';
import {
  opMetaReplan,
  opPlanEmitStep,
  opPlanExecuteNextStep,
  opPlanFinalizeInitial,
  opPlanMarkReplanDone,
} from './planner.mjs';
import {
  opExploreSerendipity,
  opMemoryBridge,
  opMemoryConsolidate,
  opMemoryRecallContext,
  opQuerySolve,
  opSolveAbduce,
  opSolveCompare,
  opSolveDeduce,
  opSolveHonestUnknown,
  opSolveHypothetical,
  opSolveOpenChat,
} from './solvers.mjs';
import {
  opDiscourseComposeAndRealize,
  opTransformCompose,
  opTransformSummarize,
} from './transforms.mjs';

export function createRewriterRegistry() {
  return {
    'turn.assimilate': opTurnAssimilate,
    'memory.recall_context': opMemoryRecallContext,
    'memory.consolidate': opMemoryConsolidate,
    'memory.bridge': opMemoryBridge,
    'plan.emit_step': opPlanEmitStep,
    'plan.finalize_initial': opPlanFinalizeInitial,
    'plan.execute_next_step': opPlanExecuteNextStep,
    'plan.mark_replan_done': opPlanMarkReplanDone,
    'meta.replan': opMetaReplan,
    'query.solve': opQuerySolve,
    'solve.deduce': opSolveDeduce,
    'solve.abduce': opSolveAbduce,
    'solve.compare': opSolveCompare,
    'solve.hypothetical': opSolveHypothetical,
    'solve.open_chat': opSolveOpenChat,
    'solve.honest_unknown': opSolveHonestUnknown,
    'explore.serendipity': opExploreSerendipity,
    'transform.summarize': opTransformSummarize,
    'transform.compose': opTransformCompose,
    'discourse.compose_and_realize': opDiscourseComposeAndRealize,
  };
}
