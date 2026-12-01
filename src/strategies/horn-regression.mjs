import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { parseSop } from '../core/sop.mjs';
import { emitMoveWires, realizeReply } from './common-reply.mjs';
import {
  activateTwoStageSubgraph,
  groundCircuit,
  solvePrimaryFindings,
} from './shared-grounding.mjs';

const HORN_FILE = fileURLToPath(new URL('../../knowledge/rules/horn-regression/rules.sop', import.meta.url));
const KERNEL_SCHEMA = fileURLToPath(new URL('../../schemas/w.s2a.kernel.schema.sop', import.meta.url));

/**
 * The discourse plan of this strategy: which move carries which finding role. It is the only
 * thing the class decides about the reply — every English template lives in
 * knowledge/rules/discourse/patterns.sop and the preferences in knowledge/preferences/.
 *
 * The plan states the epistemic order of a horn answer: acknowledge what was just told, say what
 * is unknown before anything else, name the missing slots, deliver the direct answer, and finally
 * cite the proof-checked entailment.
 */
const MOVE_PLAN = [
  { move: 'ack_remember', role: 'remembered' },
  { move: 'honest_unknown', role: 'unknown' },
  { move: 'partial_missing', role: 'missing' },
  { move: 'answer_primary', role: 'primary', limit: 2 },
  { move: 'cite_entailment', role: 'link', limit: 1 },
];

/**
 * Strategy 3: `horn-regression` (adapted from SOP_Lang_v2 / soplab).
 * Executes positive Horn rule closure over `knowledge/rules/horn-regression/rules.sop`, verifies every derivation
 * through the independent `proof-checker.mjs` (`ENTAILED` / `DIRECT` / `UNKNOWN`), and runs
 * Goal-Regression planning over communicative obligations `G+` with propagated `forbidden` invariants.
 *
 * The strategy owns no text and no reply code: the closure (`horn.closure`) and the Goal
 * Regression (`horn.goal_regression`) are registry ops, the reply is `chat.reply`, and this class
 * only decides their order and the move plan it hands to the common realizer.
 */
export class HornRegressionStrategy {
  constructor({ hornFile = HORN_FILE, fanoutCap = 28 } = {}) {
    this.name = 'horn-regression';
    this.hornFile = hornFile;
    this.fanoutCap = fanoutCap;
    const wires = parseSop(readFileSync(hornFile, 'utf8'));
    if (existsSync(KERNEL_SCHEMA)) {
      const check = new SchemaValidator([KERNEL_SCHEMA]).validate(wires, { strictUnknownTypes: true });
      if (!check.ok) throw new Error(`Invalid horn-rules schema: ${JSON.stringify(check.violations.slice(0, 3))}`);
    }
  }

  async run(initialCircuit, ctx) {
    const circuit = initialCircuit.fork();
    groundCircuit(circuit, ctx);

    const subgraph = activateTwoStageSubgraph(circuit, ctx.catalog, ctx.session, { fanoutCap: this.fanoutCap });
    const qKind = solvePrimaryFindings(circuit, ctx);

    // Capability 1: proof-checked closure, narrowed to the entailments this turn can answer with
    // (entities it is focused on, nothing it already delivered).
    const closure = ctx.rewriters['horn.closure']({
      circuit,
      args: { files: [this.hornFile], subgraph, turnOnly: true, skipSaid: true },
      ctx,
      wave: 4,
    });

    // Capability 2: Goal Regression over the obligations the findings imply, as plan wires.
    const regression = ctx.rewriters['horn.goal_regression']({
      circuit,
      args: { mode: qKind },
      ctx,
      wave: 4,
    });

    // Data only: the move plan, then the ONE common chat tool realizes the reply.
    emitMoveWires(circuit, MOVE_PLAN, { wave: 5, viaOp: 'horn.moves' });
    await realizeReply(circuit, ctx, 5);

    circuit.recordTrace({
      wave: 5,
      phase: 'horn_regression',
      obligations: regression.obligations,
      forbidden: regression.forbidden,
      proofVerification: {
        allValid: closure.allValid,
        verifiedCount: closure.verifiedCount,
        epistemicTags: regression.tags,
      },
    });

    return {
      circuit,
      waves: 5,
      meta: {
        strategy: 'horn-regression',
        obligations: regression.obligations,
        entailedCount: closure.verifiedCount,
        allProofsValid: closure.allValid,
        epistemicTags: regression.tags,
      },
    };
  }
}
