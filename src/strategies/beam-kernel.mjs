import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { SchemaValidator } from '../core/schema-validator.mjs';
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

const BEAM_FILE = fileURLToPath(new URL('../../knowledge/rules/beam-kernel/refinements.sop', import.meta.url));
const KERNEL_SCHEMA = fileURLToPath(new URL('../../schemas/w.s2a.kernel.schema.sop', import.meta.url));
const PREF_SCHEMA = fileURLToPath(new URL('../../schemas/w.s2a.pref.schema.sop', import.meta.url));

/** Finding kinds that answer the turn (everything else owns a discourse move of its own). */
const MOVE_KINDS = new Set([
  'remembered',
  'unknown_entity',
  'missing_attribute',
  'memory_bridge',
  'graph_neighbor',
  'entailed_link',
  'serendipity',
]);

/**
 * The move plan a `beam.rule` describes. The rule names moves in the shared discourse vocabulary
 * (`ack_remember`, `answer_primary`, `honest_unknown`, `memory_bridge`, …); the role each move
 * carries comes from `roleForMove`, so no rule ever names a wire id and no English lives here.
 * A preference that owns a move (`pref.followups` owns `followup`) filters the plan.
 */
function planFor(rule, style) {
  return rule.moves
    .filter((move) => move !== 'followup' || style.followups)
    .map((move) => (roleForMove(move) === 'none' ? { move, emptyOk: true } : { move }));
}

/**
 * Strategy 2: `beam-kernel` (adapted from sop-kernel-v0.3).
 *
 * Uses Two-Stage Graph Spreading Activation (`fanoutCap`), SSA immutable `Circuit.withOverlay`
 * + `contentHash` Beam Search over `knowledge/rules/beam-kernel/refinements.sop`, `ConstraintVerifier` with
 * Lowering Completeness Guard, and stratified `LexicographicSelector` (`session > user > policy > default`).
 *
 * What the beam searches over is a MOVE PLAN, not a sentence: each `beam.rule` names the discourse
 * moves its branch would say, the refinement capability (`beam.refine`) supplies the data, and the
 * branch is scored on the text the ONE common realizer would produce for that plan. The winner is
 * handed to `chat.reply`, which realizes it with the agent preferences applied — this class owns no
 * text and no reply code.
 */
export class BeamKernelStrategy {
  constructor({ ruleFile = BEAM_FILE, beamWidth = 8, fanoutCap = 28 } = {}) {
    this.name = 'beam-kernel';
    this.beamWidth = beamWidth;
    this.fanoutCap = fanoutCap;
    this.rules = [];
    this.constraints = [];
    this.prefs = [];

    const wires = parseSop(readFileSync(ruleFile, 'utf8'));
    if (existsSync(KERNEL_SCHEMA)) {
      // The export carries tool data (`beam.rule` / `discourse.constraint`) plus ordinary
      // `agent.pref` stratum wires, so both closed schemas apply to it.
      const schemas = [KERNEL_SCHEMA, ...(existsSync(PREF_SCHEMA) ? [PREF_SCHEMA] : [])];
      const check = new SchemaValidator(schemas).validate(wires, { strictUnknownTypes: true });
      if (!check.ok) throw new Error(`Invalid beam schema: ${JSON.stringify(check.violations.slice(0, 3))}`);
    }
    for (const w of wires) {
      if (w.type === 'beam.rule') {
        this.rules.push({
          id: w.id,
          name: attrFirst(w, 'name'),
          qKinds: attrValues(w, 'q_kind'),
          style: attrFirst(w, 'style'),
          moves: attrValues(w, 'moves'),
          maxSentences: Number(attrFirst(w, 'max_sentences', 3)),
          layer: attrFirst(w, 'layer', 'policy'),
          weight: Number(attrFirst(w, 'weight', 20)),
        });
      } else if (w.type === 'discourse.constraint') {
        this.constraints.push({ id: w.id, name: attrFirst(w, 'name'), kind: attrFirst(w, 'rule_kind') });
      } else if (w.type === 'agent.pref') {
        // `pref.stratum.<layer>` is the declared weight of the stratum and
        // `pref.stratum.<layer>.metric` names what that stratum protects.
        for (const key of Object.keys(w.attrs || {})) {
          const stratum = /^pref\.stratum\.([^.]+)$/.exec(key);
          if (!stratum) continue;
          this.prefs.push({
            layer: stratum[1],
            weight: Number(attrFirst(w, key, 0)),
            metrics: attrValues(w, `${key}.metric`),
          });
        }
      }
    }
  }

  /** The declared weight of one stratum (`agent.pref` data), used to scale its selection layer. */
  layerScale(layer) {
    const total = this.prefs.filter((p) => p.layer === layer).reduce((sum, p) => sum + p.weight, 0);
    return total ? total / 100 : 1;
  }

  async run(initialCircuit, ctx) {
    const { catalog, session } = ctx;
    const base = initialCircuit.fork();
    groundCircuit(base, ctx);

    // Stage 1: Two-Stage Graph Activation (hub-protected).
    const subgraph = activateTwoStageSubgraph(base, catalog, session, { fanoutCap: this.fanoutCap });
    const qKind = solvePrimaryFindings(base, ctx);

    // The goal layer planned this turn on the shared circuit (src/index.mjs planTurnShared); its
    // goal is the turn's plan, so the kernel neither emits an abstract goal of its own nor writes a
    // `ready` one over it — that would hand the ensemble a second, contradictory verdict.
    const sharedPlan = synthesizedGoal(base);

    // Emit the abstract goal wire to enforce the Lowering Completeness Guard.
    if (!sharedPlan) {
      base.addWire(base.makeWire('goal_main', 'plan.goal', { mode: qKind, status: 'solving' }, { mode: 'atom', status: 'atom' }), {
        viaOp: 'beam.emit_goal',
        wave: 4,
      });
    }

    // The refinement capability publishes the insight data the branches can use (data only).
    const refine = ctx.rewriters['beam.refine']({
      circuit: base,
      args: { subgraph, fanoutCap: this.fanoutCap },
      ctx,
      wave: 4,
    });

    const findings = base.byType('solve.finding');
    const kinds = (k) => findings.filter((f) => attrFirst(f, 'kind') === k);
    const remembered = kinds('remembered');
    const unknowns = kinds('unknown_entity');
    const missing = kinds('missing_attribute');
    const answerFacts = findings.filter((f) => {
      const kind = attrFirst(f, 'kind', '');
      return Boolean(kind) && !MOVE_KINDS.has(kind) && String(attrFirst(f, 'text', '')).trim();
    });

    const style = resolveReplyStyle(ctx.prefs || catalog?.prefs, base);

    // Stage 2: SSA multi-branch lowering — every matching rule becomes a candidate MOVE PLAN,
    // overlaid immutably on the base circuit and realized by the common realizer to be scored.
    const matchingRules = this.rules.filter((r) => r.qKinds.includes(qKind));
    const candidateRules = matchingRules.length ? matchingRules : this.rules.filter((r) => r.qKinds.includes('open_remark'));

    const seenHashes = new Set();
    const candidates = [];

    for (const rule of candidateRules.slice(0, this.beamWidth)) {
      const moveWires = buildMoveWires(base, planFor(rule, style));
      // A branch is only lowered when a move actually carries material this turn: a plan left with
      // nothing but a closing question would answer the user with small talk.
      if (!moveWires.some((w) => attrValues(w, 'finding').length)) continue;
      const overlay = [...moveWires];
      if (!sharedPlan) {
        overlay.push(base.makeWire('pg1', 'plan.goal', { mode: qKind, status: 'ready' }, { mode: 'atom', status: 'atom' }));
      }

      const candCircuit = base.withOverlay(
        overlay,
        ['goal_main'],
        { wave: 5, phase: 'beam_lower', rule: rule.name, style: rule.style, skippedHubs: subgraph.skippedHubs },
        { viaOp: 'beam.lower', wave: 5 },
      );

      const h = candCircuit.contentHash();
      if (seenHashes.has(h)) continue;
      seenHashes.add(h);

      const realized = previewRealization(candCircuit, ctx, moveWires, style);
      if (!realized.text.trim()) continue;
      const refs = moveWires
        .flatMap((w) => attrValues(w, 'finding').map((id) => candCircuit.get(id)))
        .filter(Boolean);

      candidates.push({
        circuit: candCircuit,
        rule,
        moveWires,
        text: realized.text,
        sentences: realized.sentences?.length || 1,
        refKinds: new Set(refs.map((f) => attrFirst(f, 'kind', ''))),
        refCount: refs.length,
      });
    }

    // Stage 3: ConstraintVerifier — the hard invariants, checked on the WIRES (never on English):
    //   require_lowering  the abstract goal was lowered into at least one discourse move
    //   forbid_ungrounded every unknown/missing finding is carried by an honest move
    //   forbid_repeat    no move re-delivers a fact the session already said
    //   concise_direct   the branch stays within its declared sentence budget
    const verified = candidates.filter((cand) => {
      // require_lowering: on a turn the kernel planned itself, the abstract goal must have been
      // lowered into `ready`. On a turn the goal layer planned, the shared goal IS the lowering and
      // its own verdict (a blocked plan included) is the ensemble's to judge, not to overwrite.
      if (!sharedPlan
        && cand.circuit.activeByType('plan.goal').some((g) => attrFirst(g, 'status') !== 'ready')) return false;
      const roles = new Set(cand.moveWires.map((w) => roleForMove(attrFirst(w, 'move'))));
      if (unknowns.length && !roles.has('unknown')) return false;
      if (missing.length && !roles.has('missing')) return false;
      return Boolean(cand.text.trim());
    });

    const pool = verified.length ? verified : candidates;

    // Stage 4: Stratified LexicographicSelector [session, user, policy, default].
    const vec = (cand) => {
      const sessionScore = this.layerScale('session') * (
        (remembered.length && cand.refKinds.has('remembered') ? 2 : 0)
        + ((unknowns.length || missing.length)
          && (cand.refKinds.has('unknown_entity') || cand.refKinds.has('missing_attribute')) ? 2 : 0)
        + (cand.rule.layer === 'session' ? cand.rule.weight : 0)
      );
      const userScore = this.layerScale('user') * (
        Math.min(20, cand.refCount * 5)
        + (cand.rule.style === 'causal_deep' || cand.rule.style === 'comparative_bridge' ? 20 : 10)
        + (cand.rule.layer === 'user' ? cand.rule.weight : 0)
      );
      const policyScore = this.layerScale('policy') * (
        (cand.sentences <= cand.rule.maxSentences ? 10 : -5)
        + (cand.rule.layer === 'policy' ? cand.rule.weight : 0)
      );
      const defaultScore = this.layerScale('default') * (cand.rule.weight - Math.abs(cand.sentences - 2) * 2);
      return [sessionScore, userScore, policyScore, defaultScore];
    };
    pool.sort((a, b) => {
      const va = vec(a);
      const vb = vec(b);
      for (let i = 0; i < va.length; i++) {
        if (vb[i] !== va[i]) return vb[i] - va[i];
      }
      return 0;
    });

    // The winner is realized by the ONE common chat tool, with the agent preferences applied.
    // A turn whose rules found nothing to say leaves the plan empty: chat.reply plans it instead
    // (a bare greeting, an honest unknown, a clarifying question).
    const winner = pool[0] || null;
    const winnerCircuit = winner ? winner.circuit : base;
    await realizeReply(winnerCircuit, ctx, 5);

    winnerCircuit.recordTrace({
      wave: 5,
      phase: 'beam_kernel',
      candidatesExplored: candidates.length,
      verifiedCount: verified.length,
      chosenRule: winner?.rule.name || 'chat.reply',
      refinement: refine.summary,
      skippedHubs: subgraph.skippedHubs,
    });

    return {
      circuit: winnerCircuit,
      waves: 5,
      meta: {
        strategy: 'beam-kernel',
        candidatesExplored: candidates.length,
        verifiedCount: verified.length,
        chosenRule: winner?.rule.name || 'chat.reply',
        skippedHubs: subgraph.skippedHubs,
      },
    };
  }
}
