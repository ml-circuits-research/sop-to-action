import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues } from '../core/sop.mjs';
import { resolveReplyStyle } from '../rewriters/transforms.mjs';
import {
  buildMoveWires,
  previewRealization,
  realizeReply,
  roleForMove,
} from './common-reply.mjs';
import {
  activateTwoStageSubgraph,
  groundCircuit,
  solvePrimaryFindings,
  synthesizedGoal,
} from './shared-grounding.mjs';

const HORN_FILE = fileURLToPath(new URL('../../knowledge/rules/horn-regression/rules.sop', import.meta.url));

/** Finding kinds that own their own discourse move and are never the turn's direct answer. */
const NON_ANSWER_KINDS = new Set([
  'remembered',
  'unknown_entity',
  'missing_attribute',
  'serendipity',
  'memory_bridge',
  'bridge_fact',
  'entailed_link',
  'graph_neighbor',
  'anchor',
  'clarify',
  'confirmation',
  'social_ack',
  'decline',
  'decline_command',
]);

/** Question attributes that ask for one narrow slot: a two-sentence answer beats a woven one. */
const NARROW_ATTRS = new Set(['creator', 'era_or_year', 'capital', 'neighbour', 'landlocked', 'size_or_area', 'day_or_orbit']);

/** Exact output (arithmetic, units, self/meta, practical guides) is answered directly. */
function isDirectFinding(f) {
  const shard = String(attrFirst(f, 'source_shard', ''));
  const attr = attrFirst(f, 'attr', '');
  return shard.startsWith('utility:')
    || shard === 'session.self'
    || shard === 'session.meta'
    || shard.startsWith('practical/')
    || shard.startsWith('local:wsd')
    || ['epistemic_confirm', 'user_identity', 'critique_ack', 'social', 'status'].includes(attr);
}

/** The leading two words of a text — the opener signature the anti-repetition policy rotates on. */
function leadSignature(text) {
  return String(text ?? '').trim().toLowerCase().split(' ').filter(Boolean).slice(0, 2).join(' ');
}

/**
 * Strategy 4: `guided-synthesis` (combined symbolic strategy, the default).
 *
 * Runs the same symbolic pipeline as before — exact solvers, episodic teaching, two-stage graph
 * activation, Horn closure, memory bridges — but owns NO text: every stage is a registry op that
 * publishes DATA (`solve.finding`), every candidate reply is a MOVE PLAN realized by the one
 * common realizer, and the winner is handed to `chat.reply` with the agent preferences applied.
 *
 * The branch search is what the strategy still decides: it plans several discourse move plans,
 * previews each one's realization through the common realizer (so a branch is scored on exactly
 * the text chat.reply would emit), and selects with the stratified lexicographic order
 * [session, user, policy, default] the design review documents (§3).
 */
export class GuidedSynthesisStrategy {
  constructor({ hornFile = HORN_FILE, fanoutCap = 28 } = {}) {
    this.name = 'guided-synthesis';
    this.hornFile = hornFile;
    this.fanoutCap = fanoutCap;
  }

  async run(initialCircuit, ctx) {
    const { session } = ctx;
    const base = initialCircuit.fork();
    groundCircuit(base, ctx);

    // ---- Stage 1-3: the capabilities, in the order this strategy orders them ---------------
    // A QUD follow-up / repair answers from session state; otherwise the exact solvers run, then
    // episodic teaching; only an unresolved turn goes on to graph activation and Horn closure.
    let branch = null;
    let subgraph = { allEntities: [], primaryEntities: [], neighborEntities: [], skippedHubs: 0 };
    let closure = { derivations: [], verifiedCount: 0 };

    const qud = ctx.rewriters['episodic.qud']({ circuit: base, args: {}, ctx, wave: 3 });
    if (qud?.resolved) {
      branch = qud.kind || 'episodic_qud';
    } else {
      ctx.rewriters['utility.solve']({ circuit: base, args: {}, ctx, wave: 3 });
      const solved = base.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'direct_fact');
      if (!solved) {
        const teach = await ctx.rewriters['episodic.teach']({ circuit: base, args: {}, ctx, wave: 3 });
        if (teach?.handled) branch = teach.mode || 'episodic_qud';
      }
    }

    let qKind = attrFirst(base.byType('turn.question')[0], 'kind', 'open_remark');
    if (!branch) {
      subgraph = activateTwoStageSubgraph(base, ctx.catalog, session, { fanoutCap: this.fanoutCap });
      qKind = solvePrimaryFindings(base, ctx);
      closure = ctx.rewriters['horn.closure']({
        circuit: base,
        args: { files: [this.hornFile], subgraph, turnOnly: true, skipSaid: true },
        ctx,
        wave: 4,
      });
      ctx.rewriters['beam.refine']({ circuit: base, args: { subgraph }, ctx, wave: 4 });
    }

    const style = resolveReplyStyle(ctx.prefs || ctx.catalog?.prefs, base);
    const findings = base.byType('solve.finding');
    const kinds = (k) => findings.filter((f) => attrFirst(f, 'kind') === k);
    const answerFacts = findings.filter((f) => {
      const kind = attrFirst(f, 'kind', '');
      return Boolean(kind) && !NON_ANSWER_KINDS.has(kind) && String(attrFirst(f, 'text', '')).trim();
    });
    const remembered = kinds('remembered');
    const unknowns = kinds('unknown_entity');
    const missing = kinds('missing_attribute');
    const links = kinds('entailed_link');
    const neighbors = kinds('graph_neighbor');
    const bridges = kinds('memory_bridge');

    // Social intents key on the turn's intent KIND, not on the question attr: a CONTENT greet
    // ("Hello, I just saw a penguin") carries turn.question kind=open_remark but turn.intent
    // kind=greet, and the intent is authoritative for social moves.
    const turnKind = attrFirst(base.byType('turn.question')[0], 'kind', '');
    const intentKind = attrFirst(base.byType('turn.intent')[0], 'kind', '');
    const isGreetTurn = qKind === 'greet' || turnKind === 'greet' || intentKind === 'greet';

    // ---- Stage 4: candidate MOVE PLANS (data only — no sentence is composed here) ----------
    const ack = { move: 'ack_remember', role: 'remembered' };
    const plans = [];

    if (unknowns.length) {
      // Say what is unknown first, then stand on the one fact that IS verified.
      plans.push({
        name: 'honest_unknown_branch',
        tier: 3,
        reason: 'unknown_entity',
        moves: [ack, { move: 'honest_unknown', role: 'unknown' }, { move: 'confirm_anchor', role: 'primary', limit: 1 }],
      });
    } else if (qKind === 'summarize' || qKind === 'compose') {
      plans.push({
        name: `meta_${qKind}`,
        tier: 3,
        moves: [ack, { move: 'answer_primary', role: 'primary', limit: 2 }, { move: 'cite_entailment', role: 'link', limit: 1 }],
      });
    } else if (answerFacts.length) {
      const direct = answerFacts.some(isDirectFinding);
      if (direct) {
        // Exact output (math, units, a practical guide) is the answer: two sentences, no weaving.
        plans.push({
          name: 'utility_direct_branch',
          tier: 3,
          moves: [ack, { move: 'answer_primary', role: 'primary', limit: 2 }],
        });
      } else {
        plans.push({
          name: 'deep_woven_branch',
          tier: 2,
          reason: answerFacts.some((f) => attrFirst(f, 'kind') === 'class_exception') ? 'exception_discovered' : null,
          moves: [
            ack,
            { move: 'answer_primary', role: 'primary', limit: 2 },
            { move: 'answer_bridge', role: 'bridge_fact', limit: 1 },
            { move: 'graph_neighbor', role: 'neighbor', limit: 1 },
            { move: 'memory_bridge', role: 'bridge', limit: 1 },
          ],
        });
        plans.push({
          name: 'horn_linked_branch',
          tier: 2,
          reason: answerFacts.some((f) => attrFirst(f, 'kind') === 'class_exception') ? 'exception_discovered' : null,
          moves: [
            ack,
            { move: 'answer_primary', role: 'primary', limit: 1 },
            { move: 'cite_entailment', role: 'link', limit: 1 },
            { move: 'memory_bridge', role: 'bridge', limit: 1 },
          ],
        });
        // Crisp two-sentence answer: preferred for a narrow slot question (creator, year, capital).
        plans.push({
          name: 'crisp_direct_branch',
          tier: 1,
          moves: [ack, { move: 'answer_primary', role: 'primary', limit: 2 }],
        });
      }
    } else if (missing.length) {
      plans.push({
        name: 'honest_partial_pivot',
        tier: 3,
        reason: 'missing_attribute_pivot',
        moves: [ack, { move: 'partial_missing', role: 'missing' }, { move: 'graph_neighbor', role: 'neighbor', limit: 1 }],
      });
    } else if (qKind === 'open_remark' || isGreetTurn) {
      // An open remark (or a greet that carries content) says the activated neighbour fact about
      // the thing the user just named, plus the memory bridge back to a stated interest. Both are
      // on-topic material (`pref.digressions=on_topic`), published by `beam.refine` above. A bare
      // greet on a fresh session finds nothing here, and the reply op answers it with the greeting
      // pattern data alone.
      plans.push({
        name: 'open_cultural_weave',
        tier: 2,
        moves: [ack, { move: 'graph_neighbor', role: 'neighbor', limit: 2 }, { move: 'memory_bridge', role: 'bridge', limit: 1 }],
      });
    } else {
      // A resolved concrete question with nothing verified to say: the honest abstention, from
      // the `honest_abstain` pattern data (never a clarify on a turn that resolved a referent).
      ctx.rewriters['solve.abstain']({ circuit: base, args: {}, ctx, wave: 4 });
      plans.push({
        name: 'honest_unanswered_question',
        tier: 3,
        moves: [ack, { move: 'honest_unknown', role: 'unknown' }],
      });
    }

    const seenHashes = new Set();
    const candidates = [];
    for (const plan of plans) {
      const moveWires = buildMoveWires(base, plan.moves);
      // A branch is only lowered when a move actually carries material: a plan left with nothing
      // but a closing question would answer the user with small talk.
      if (!moveWires.some((w) => attrValues(w, 'finding').length)) continue;
      // The branch's own goal wire is emitted only on a turn the goal layer stood down on: when the
      // shared plan exists its goal carries the verdict (`blocked` included), and a second one
      // written here would overwrite the mode and status the ensemble judges candidates on.
      const overlay = [...moveWires];
      if (!synthesizedGoal(base)) {
        overlay.push(base.makeWire('pg1', 'plan.goal', { mode: qKind, status: 'ready' }, { mode: 'atom', status: 'atom' }));
      }
      if (plan.reason) {
        overlay.push(base.makeWire(base.nextId('rw'), 'plan.rewrite', {
          reason: plan.reason,
          new_cap: plan.name,
          by_rule: 'guided_synthesis',
        }, { reason: 'atom', new_cap: 'atom', by_rule: 'atom' }));
      }
      const candCircuit = base.withOverlay(overlay, [], {
        wave: 5,
        phase: 'guided_synthesis',
        branch: plan.name,
        verifiedHorn: closure.verifiedCount,
      });
      const hash = candCircuit.contentHash();
      if (seenHashes.has(hash)) continue;
      seenHashes.add(hash);

      const realized = previewRealization(candCircuit, ctx, moveWires, style);
      if (!realized.text.trim()) continue;
      candidates.push({
        circuit: candCircuit,
        plan,
        moveWires,
        text: realized.text,
        sentences: realized.sentences?.length || 1,
        roles: new Set(moveWires.map((w) => roleForMove(attrFirst(w, 'move')))),
      });
    }

    // ---- Stage 5: stratified lexicographic selection [session, user, policy, default] ------
    const questionAttr = attrFirst(base.byType('turn.question')[0], 'attr', '');
    const narrow = NARROW_ATTRS.has(questionAttr);
    const recentLeads = new Set(session.usedOpeners || []);
    // The `user` tier asks "does this reply answer what was asked": it counts how many of the
    // turn's own answer findings the plan actually carries. A plan that spends its sentence budget
    // on the question's material beats one that spends it on an aside about the same entity.
    const answerIds = new Set(answerFacts.map((f) => f.id));
    const covered = new Map(candidates.map((c) => [c, new Set(
      c.moveWires.flatMap((w) => attrValues(w, 'finding')).filter((id) => answerIds.has(id)),
    ).size]));
    const score = (c) => {
      const bareGreet = isGreetTurn && !remembered.length;
      const sessionScore = (unknowns.length && c.roles.has('unknown') ? 10 : 0) + c.plan.tier;
      const userScore = bareGreet && !narrow
        ? (c.roles.has('serendipity') ? 20 : 10)
        : (covered.get(c) || 0) * 10 + (narrow && c.sentences <= 2 ? 5 : 0);
      const policyScore = (recentLeads.has(leadSignature(c.text)) ? -15 : 15) + (c.sentences <= 3 ? 10 : -5);
      const defaultScore = 20 - Math.abs(c.sentences - (narrow ? 2 : 3)) * 3;
      return [sessionScore, userScore, policyScore, defaultScore];
    };
    candidates.sort((a, b) => {
      const va = score(a);
      const vb = score(b);
      for (let i = 0; i < va.length; i++) {
        if (vb[i] !== va[i]) return vb[i] - va[i];
      }
      return 0;
    });

    // The winner is realized by the ONE common chat tool, with the agent preferences applied. A
    // turn whose plans found nothing to say leaves the base circuit: chat.reply then plans the
    // turn itself (the greeting pattern, a follow-up, the clarifying question).
    const winner = candidates[0] || null;
    const winnerCircuit = winner ? winner.circuit : base;
    await realizeReply(winnerCircuit, ctx, 5);

    const reply = attrFirst(winnerCircuit.get('reply1'), 'text', '');
    session.usedOpeners = [leadSignature(reply), ...(session.usedOpeners || [])].slice(0, 4);

    winnerCircuit.recordTrace({
      wave: 5,
      phase: 'guided_synthesis',
      branch: winner?.plan.name || 'chat.reply',
      candidatesExplored: candidates.length,
      verifiedHorn: closure.verifiedCount,
      skippedHubs: subgraph.skippedHubs,
    });

    return {
      circuit: winnerCircuit,
      waves: 5,
      meta: {
        strategy: 'guided-synthesis',
        branch: winner?.plan.name || 'chat.reply',
        qKind: branch || qKind,
        entities: [...new Set(base.byType('turn.entity').map((e) => attrFirst(e, 'name')).filter(Boolean))],
        candidatesExplored: candidates.length,
        entailedCount: closure.verifiedCount,
        skippedHubs: subgraph.skippedHubs,
      },
    };
  }
}
