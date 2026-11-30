import { attrFirst } from '../core/sop.mjs';
import { processEpisodicAndQud, tryResolveQudTurn } from '../rewriters/episodic-qud.mjs';
import { opUtilitySolve } from '../rewriters/utility-solvers.mjs';
import { GuidedSynthesisStrategy } from './guided-synthesis.mjs';
import { capFirst, endSentence, groundCircuit, recordSessionTurn } from './shared-grounding.mjs';

/**
 * Strategy 5: `episodic-qud` (Live In-Session Learning + Paragraph Reading Comprehension + QUD State).
 * - Compiles multi-sentence paragraphs and user-taught rules directly from `soplang-nlu` `syntax.*` wires
 *   into episodic session state verified by `proof-checker.mjs`.
 * - Tracks Question Under Discussion (`session.qud`: result sets, ordinal follow-ups, conversational WSD repair).
 * - Delegates encyclopedic / general-culture chat seamlessly to `GuidedSynthesisStrategy`.
 */
export class EpisodicQudStrategy {
  constructor() {
    this.name = 'episodic-qud';
    this.guided = new GuidedSynthesisStrategy();
  }

  async run(initialCircuit, ctx) {
    const { text, session } = ctx;
    const base = initialCircuit.fork();
    groundCircuit(base, ctx);

    const earlyQud = tryResolveQudTurn({ text, circuit: base, ctx });
    let epiRes = earlyQud
      ? { handled: true, mode: earlyQud.kind, findings: [earlyQud], verification: { verifiedCount: 0 } }
      : { handled: false, mode: null, findings: [], verification: { verifiedCount: 0 } };

    if (!epiRes.handled) {
      opUtilitySolve({ circuit: base, ctx, wave: 3 });
      const solvedUtility = base.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'direct_fact');
      if (!solvedUtility) {
        epiRes = await processEpisodicAndQud({ text, circuit: base, ctx });
      }
    }
    if (epiRes.handled && epiRes.findings.length) {
      const findingWires = epiRes.findings.map((f) => base.makeWire(base.nextId('sf'), 'solve.finding', {
        kind: f.kind || 'direct_fact',
        entity: f.entity || undefined,
        attr: f.attr || undefined,
        val: f.val !== undefined ? String(f.val) : undefined,
        text: f.text,
        source_shard: f.sourceShard || 'utility:episodic',
        interest: '6.50',
      }, {
        kind: 'atom',
        entity: 'atom',
        attr: 'atom',
        val: 'string',
        text: 'string',
        source_shard: 'string',
        interest: 'atom',
      }));

      const replyText = endSentence(capFirst(epiRes.findings[0].text));
      const stepW = base.makeWire(base.nextId('ps'), 'plan.step', {
        cap: 'episodic.qud',
        order: '1',
        status: 'done',
        by_rule: epiRes.mode || 'episodic_qud',
      }, { cap: 'atom', order: 'integer', status: 'atom', by_rule: 'atom' });
      const goalW = base.makeWire('goal1', 'plan.goal', {
        mode: epiRes.mode || 'episodic_qud',
        status: 'ready',
        steps: `$${stepW.id}`,
      }, { mode: 'atom', status: 'atom', steps: 'ref' });
      const moveW = base.makeWire('dm1', 'discourse.move', {
        order: '1',
        move: 'answer_primary',
        finding: findingWires.map((w) => `$${w.id}`),
      }, { order: 'integer', move: 'atom', finding: 'ref' });
      const replyW = base.makeWire('reply1', 'chat.reply', { text: replyText }, { text: 'string' });

      base.applyPatch({ add: [...findingWires, stepW, goalW, moveW, replyW] }, { viaOp: 'episodic.qud', wave: 3 });
      recordSessionTurn(session, text, replyText, base, findingWires);

      return {
        circuit: base,
        waves: 4,
        meta: {
          strategy: 'episodic-qud',
          branch: epiRes.mode || 'episodic_qud',
          qKind: attrFirst(base.byType('turn.question')[0], 'kind', epiRes.mode || 'episodic_qud'),
          qudMode: epiRes.mode,
          entities: [...new Set(base.byType('turn.entity').map((e) => attrFirst(e, 'name')).filter(Boolean))],
          entailedCount: epiRes.verification?.verifiedCount || 0,
          episodicFacts: session.episodic?.facts?.length || 0,
          episodicRules: session.episodic?.rules?.length || 0,
        },
      };
    }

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
}
