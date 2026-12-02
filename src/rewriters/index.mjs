import {
  opInterpretEmitClaims,
  opInterpretEmitQuestion,
  opInterpretMarkAssimilated,
  opInterpretResolveClauses,
  opLexBind,
} from './assimilate.mjs';
import { opIntentDispatch, opInterpretIntent } from './intent.mjs';
import { opInternetSearch } from './internet-search.mjs';
import {
  opCompareExplain,
  opKnowledgeIntrospect,
  opKnowledgeRandomFact,
  opSessionCapabilities,
  opSessionRecallRequest,
  opSessionSetTopic,
  opTextCompose,
} from './conversational.mjs';
import { opSolveDefinition } from '../strategies/shared-grounding.mjs';
import {
  opGoalSynthesize,
  opMetaReplan,
  opPlanEmitStep,
  opPlanExecuteNextStep,
  opPlanFinalizeInitial,
  opPlanMarkReplanDone,
  opPlanRefineNext,
  opPlanResolveConstraints,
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
  opTextExtract,
  opTextExtractItems,
  opTextGrammarCheck,
  opTextLmRankEdits,
  opTextOutline,
  opTextProofread,
  opTextRewrite,
  opTextSpellCheck,
  opTextSummarize,
} from './text-tools.mjs';
import {
  opChatReply,
  opMemoryConfirmLast,
  opTransformCompose,
  opTransformSummarize,
} from './transforms.mjs';
import {
  opBeamRefine,
  opEpisodicQud,
  opEpisodicTeach,
  opHornClosure,
  opHornGoalRegression,
  opSolveAbstain,
} from './capabilities.mjs';
import { opUtilitySolve } from './utility-solvers.mjs';

export function createRewriterRegistry() {
  return {
    'lex.bind': opLexBind,
    'interpret.emit_claims': opInterpretEmitClaims,
    'interpret.emit_question': opInterpretEmitQuestion,
    'interpret.resolve_clauses': opInterpretResolveClauses,
    'interpret.mark_assimilated': opInterpretMarkAssimilated,
    'interpret.intent': opInterpretIntent,
    'intent.dispatch': opIntentDispatch,
    'memory.recall_context': opMemoryRecallContext,
    'memory.consolidate': opMemoryConsolidate,
    'memory.bridge': opMemoryBridge,
    'goal.synthesize': opGoalSynthesize,
    'plan.emit_step': opPlanEmitStep,
    'plan.finalize_initial': opPlanFinalizeInitial,
    'plan.execute_next_step': opPlanExecuteNextStep,
    'plan.resolve_constraints': opPlanResolveConstraints,
    'plan.refine_next': opPlanRefineNext,
    'plan.mark_replan_done': opPlanMarkReplanDone,
    'meta.replan': opMetaReplan,
    'query.solve': opQuerySolve,
    'utility.solve': opUtilitySolve,
    'solve.definition': opSolveDefinition,
    'solve.deduce': opSolveDeduce,
    'solve.abduce': opSolveAbduce,
    'solve.compare': opSolveCompare,
    'solve.hypothetical': opSolveHypothetical,
    'solve.open_chat': opSolveOpenChat,
    'solve.honest_unknown': opSolveHonestUnknown,
    'explore.serendipity': opExploreSerendipity,
    'transform.summarize': opTransformSummarize,
    'transform.compose': opTransformCompose,
    // Request-type text tools: extractive / rule-driven only (zero free generation). Every rule
    // they apply is data in knowledge/rules/plan/text-corrections.sop.
    'text.proofread': opTextProofread,
    'text.spell_check': opTextSpellCheck,
    'text.grammar_check': opTextGrammarCheck,
    'text.lm_rank_edits': opTextLmRankEdits,
    'text.summarize': opTextSummarize,
    'text.rewrite': opTextRewrite,
    'text.outline': opTextOutline,
    'text.extract': opTextExtract,
    'text.extract_items': opTextExtractItems,
    // Conversational competence: creative requests, introspection, ungrounded comparisons and
    // explicit topic switches. Dispatched by `intent.dispatch` inside `chat.reply`, so every
    // strategy answers them the same way.
    'text.compose': opTextCompose,
    'knowledge.introspect': opKnowledgeIntrospect,
    'knowledge.random_fact': opKnowledgeRandomFact,
    'session.capabilities': opSessionCapabilities,
    'session.recall_request': opSessionRecallRequest,
    'compare.explain': opCompareExplain,
    'session.set_topic': opSessionSetTopic,
    'internet.search': opInternetSearch,
    'memory.confirm_last': opMemoryConfirmLast,
    // Strategy CAPABILITIES as reusable tools (they publish data wires; chat.reply says the text).
    'episodic.qud': opEpisodicQud,
    'episodic.teach': opEpisodicTeach,
    'horn.closure': opHornClosure,
    'horn.goal_regression': opHornGoalRegression,
    'beam.refine': opBeamRefine,
    'solve.abstain': opSolveAbstain,
    'chat.reply': opChatReply,
  };
}
