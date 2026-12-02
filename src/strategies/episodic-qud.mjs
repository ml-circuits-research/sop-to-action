import { attrFirst } from '../core/sop.mjs';
import { GuidedSynthesisStrategy } from './guided-synthesis.mjs';
import { emitMoveWires, realizeReply, replyText } from './common-reply.mjs';
import { groundCircuit, recordSessionTurn, synthesizedGoal } from './shared-grounding.mjs';

/** The episodic/QUD findings this turn produced (`utility:episodic` provenance). */
function episodicFindings(circuit) {
  return circuit.activeByType('solve.finding')
    .filter((f) => String(attrFirst(f, 'source_shard', '')).startsWith('utility:episodic'));
}

/**
 * Strategy 5: `episodic-qud` (Live In-Session Learning + Paragraph Reading Comprehension + QUD State).
 * - Compiles multi-sentence paragraphs and user-taught rules directly from `soplang-nlu` `syntax.*` wires
 *   into episodic session state verified by `proof-checker.mjs`.
 * - Tracks Question Under Discussion (`session.qud`: result sets, ordinal follow-ups, conversational WSD repair).
 * - Delegates encyclopedic / general-culture chat seamlessly to `GuidedSynthesisStrategy`.
 *
 * The strategy owns no text: the QUD/teaching capability (`episodic.qud` + `episodic.teach`), the
 * exact solvers (`utility.solve`) and the reply (`chat.reply`) are all registry ops, and the only
 * thing this class decides is their order and the move plan it hands to the common realizer.
 */
export class EpisodicQudStrategy {
  constructor() {
    this.name = 'episodic-qud';
    this.guided = new GuidedSynthesisStrategy();
  }

  async run(initialCircuit, ctx) {
    const { session } = ctx;
    // Grounding dispatches the shared plan. Let the guided path ground a planned request once.
    const episodic = synthesizedGoal(initialCircuit) ? null : await this.#runEpisodic(initialCircuit, ctx);
    if (episodic) return episodic;

    const res = await this.guided.run(initialCircuit, ctx);
    return {
      ...res,
      meta: {
        ...(res.meta || {}),
        strategy: 'episodic-qud',
        episodicFacts: session.episodic?.facts?.length || 0,
        episodicRules: session.episodic?.rules?.length || 0,
      },
    };
  }

  async #runEpisodic(initialCircuit, ctx) {
    const { text, session } = ctx;
    const base = initialCircuit.fork();
    groundCircuit(base, ctx);

    // 1. A QUD follow-up ("the second one", an anaphor, a WSD repair) is answered from session
    //    state; only an unresolved turn goes on to the exact solvers and to episodic teaching.
    const qud = await ctx.rewriters['episodic.qud']({ circuit: base, args: {}, ctx, wave: 3 });
    let branch = episodicFindings(base).map((f) => attrFirst(f, 'kind', ''))[0] || null;
    if (!branch) {
      await ctx.rewriters['utility.solve']({ circuit: base, args: {}, ctx, wave: 3 });
      const solvedUtility = base.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'direct_fact');
      if (!solvedUtility) {
        await ctx.rewriters['episodic.teach']({ circuit: base, args: {}, ctx, wave: 3 });
        branch = episodicFindings(base).map((f) => attrFirst(f, 'kind', ''))[0] || null;
      }
    }

    if (branch) {
      const stepW = base.makeWire(base.nextId('ps'), 'plan.step', {
        cap: 'episodic.teach',
        order: '1',
        status: 'done',
        by_rule: branch,
      }, { cap: 'atom', order: 'integer', status: 'atom', by_rule: 'atom' });
      const goalW = base.makeWire('goal1', 'plan.goal', {
        mode: branch,
        status: 'ready',
        steps: `$${stepW.id}`,
      }, { mode: 'atom', status: 'atom', steps: 'ref' });
      base.applyPatch({ add: [stepW, goalW] }, { viaOp: 'episodic.teach', wave: 3 });

      // The episodic answer states itself; the shared planner picks it up as the primary fact.
      emitMoveWires(base, [{ move: 'answer_primary', role: 'primary' }], { wave: 4, viaOp: 'episodic.teach' });
      await realizeReply(base, ctx, 4);
      recordSessionTurn(session, text, replyText(base), base, episodicFindings(base));
      base.recordTrace({ wave: 4, phase: 'episodic', branch, op: 'chat.reply' });

      return {
        circuit: base,
        waves: 4,
        meta: {
          strategy: 'episodic-qud',
          branch,
          qKind: attrFirst(base.byType('turn.question')[0], 'kind', branch),
          qudMode: qud?.summary || null,
          entities: [...new Set(base.byType('turn.entity').map((e) => attrFirst(e, 'name')).filter(Boolean))],
          entailedCount: 0,
          episodicFacts: session.episodic?.facts?.length || 0,
          episodicRules: session.episodic?.rules?.length || 0,
        },
      };
    }

    return null;
  }
}
