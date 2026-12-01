import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { verifyProofTree } from '../core/proof-checker.mjs';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrFirst, parseSop } from '../core/sop.mjs';
import {
  activateTwoStageSubgraph,
  capFirst,
  endSentence,
  groundCircuit,
  recordSessionTurn,
  runHornClosure,
  solvePrimaryFindings,
  stripDot,
} from './shared-grounding.mjs';

const HORN_FILE = fileURLToPath(new URL('../../knowledge/rules/horn-regression/rules.sop', import.meta.url));
const KERNEL_SCHEMA = fileURLToPath(new URL('../../schemas/w.s2a.kernel.schema.sop', import.meta.url));

/**
 * Strategy 3: `horn-regression` (adapted from SOP_Lang_v2 / soplab).
 * Executes positive Horn rule closure over `knowledge/rules/horn-regression/rules.sop`, verifies every derivation
 * through the independent `proof-checker.mjs` (`ENTAILED` / `DIRECT` / `UNKNOWN`), and runs
 * Goal-Regression planning over communicative obligations `G+` with propagated `forbidden` invariants.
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
    const { text, catalog, session } = ctx;
    const circuit = initialCircuit.fork();
    groundCircuit(circuit, ctx);

    const subgraph = activateTwoStageSubgraph(circuit, catalog, session, { fanoutCap: this.fanoutCap });
    const qKind = solvePrimaryFindings(circuit, ctx);

    // Independent proof-checked Horn closure
    const hornRes = runHornClosure(subgraph.allEntities, [this.hornFile], verifyProofTree);

    const findings = circuit.byType('solve.finding');
    const remembered = findings.filter((f) => attrFirst(f, 'kind') === 'remembered');
    const unknowns = findings.filter((f) => attrFirst(f, 'kind') === 'unknown_entity');
    const missing = findings.filter((f) => attrFirst(f, 'kind') === 'missing_attribute');
    const primary = findings.filter((f) => !['remembered', 'unknown_entity', 'missing_attribute', 'serendipity', 'memory_bridge'].includes(attrFirst(f, 'kind')));

    // Build explicit communicative obligations G+ and forbidden invariants (Goal Regression)
    const obligations = [];
    if (remembered.length) obligations.push('ack_claim');
    if (unknowns.length) obligations.push('declare_unknown');
    if (missing.length) obligations.push('declare_missing_slot');
    if (primary.length) obligations.push('deliver_direct_answer');
    if (hornRes.derivations.length) obligations.push('emit_verified_entailment');
    if (!primary.length && !unknowns.length && !missing.length) obligations.push('anchor_open_discussion');

    const forbidden = new Set(['no_ungrounded_speculation', 'no_filler_when_unknown']);
    const regressionPlan = [];
    const clauses = [];
    const usedFindings = [];
    const epistemicTags = [];

    const saidTexts = new Set((session.said || []).map((s) => `${s.entity}|${s.key}|${s.val}`));

    for (const ob of obligations) {
      if (ob === 'ack_claim') {
        const nm = remembered.find((f) => attrFirst(f, 'attr') === 'name');
        const likes = remembered.filter((f) => attrFirst(f, 'attr') === 'likes').map((f) => attrFirst(f, 'val'));
        const uName = nm ? attrFirst(nm, 'val') : session.userName;
        if (likes.length) {
          clauses.push(`Noted${uName ? `, ${uName}` : ''} — I have recorded your interest in ${likes.join(' and ')}.`);
        } else if (uName) {
          clauses.push(`Nice to meet you, ${uName}.`);
        }
        usedFindings.push(...remembered);
        regressionPlan.push('op_ack_claim');
      } else if (ob === 'declare_unknown') {
        const uText = unknowns.map((f) => attrFirst(f, 'text')).join('; ');
        clauses.push(endSentence(`${capFirst(uText)} (epistemic status: UNKNOWN under open-world semantics)`));
        usedFindings.push(...unknowns);
        epistemicTags.push('UNKNOWN');
        regressionPlan.push('op_declare_unknown');
      } else if (ob === 'declare_missing_slot') {
        const mText = missing.map((f) => attrFirst(f, 'text')).join(' and ');
        clauses.push(endSentence(`Open-world check: ${mText}`));
        usedFindings.push(...missing);
        epistemicTags.push('UNKNOWN_SLOT');
        regressionPlan.push('op_declare_missing');
      } else if (ob === 'deliver_direct_answer') {
        for (const p of primary.slice(0, 2)) {
          clauses.push(endSentence(capFirst(attrFirst(p, 'text'))));
          usedFindings.push(p);
          epistemicTags.push('DIRECT');
        }
        regressionPlan.push('op_deliver_direct');
      } else if (ob === 'emit_verified_entailment') {
        // Strict relevance + forbidden guard: ONLY cite Horn derivations involving entities in the CURRENT turn
        const focusKeys = new Set(subgraph.primaryEntities.map((e) => e.displayName.toLowerCase()));
        const relevant = focusKeys.size
          ? hornRes.derivations.find((d) =>
            (focusKeys.has(d.entity.toLowerCase()) || focusKeys.has(String(d.other || '').toLowerCase()))
            && !saidTexts.has(`${d.entity}|horn|${d.text}`),
          )
          : null;

        if (relevant && !unknowns.length) {
          const alreadyMentioned = clauses.some((c) => c.toLowerCase().includes(relevant.text.toLowerCase().slice(0, 28)));
          if (!alreadyMentioned) {
            clauses.push(endSentence(`Verified link (${relevant.ruleId}): ${relevant.text}`));
            epistemicTags.push('ENTAILED');
            regressionPlan.push(`op_cite_horn(${relevant.ruleId})`);
          }
        }
      } else if (ob === 'anchor_open_discussion') {
        if (qKind === 'greet') {
          clauses.push(session.userName ? `Hello ${session.userName}! Ask me about any topic in history, science, or geography.` : 'Hello! Ask me about any topic in history, science, philosophy, or geography.');
          regressionPlan.push('op_greet');
        } else {
          let picked = null;
          for (const ent of [...subgraph.primaryEntities, ...subgraph.neighborEntities, ...catalog.allEntities().slice(0, 25)]) {
            const lf = catalog.getAttr(ent, 'lead_fact')[0] || catalog.getAttr(ent, 'causal_fact')[0] || catalog.getAttr(ent, 'about')[0];
            if (lf && !saidTexts.has(`${ent.displayName}|anchor|${lf}`)) {
              picked = { ent, lf };
              break;
            }
          }
          if (picked) {
            clauses.push(endSentence(capFirst(stripDot(picked.lf))));
            epistemicTags.push('DIRECT');
            regressionPlan.push('op_open_anchor');
          }
        }
      }
    }

    const replyText = clauses.filter(Boolean).join(' ').trim()
      || 'Open-world record is empty for this query (UNKNOWN).';

    circuit.addWire(
      circuit.makeWire('pg1', 'plan.goal', { mode: qKind, status: 'ready' }, { mode: 'atom', status: 'atom' }),
      { viaOp: 'horn.regression_plan', wave: 5 },
    );
    circuit.addWire(
      circuit.makeWire('reply1', 'chat.reply', { text: replyText }, { text: 'string' }),
      { viaOp: 'horn.realize', wave: 5 },
    );
    circuit.recordTrace({
      wave: 5,
      phase: 'horn_regression',
      obligations,
      forbidden: [...forbidden],
      regressionPlan,
      proofVerification: {
        allValid: hornRes.verification.allValid,
        verifiedCount: hornRes.verification.verifiedCount,
        epistemicTags,
      },
    });

    recordSessionTurn(session, text, replyText, circuit, usedFindings);

    return {
      circuit,
      waves: 5,
      meta: {
        strategy: 'horn-regression',
        obligations,
        entailedCount: hornRes.verification.verifiedCount,
        allProofsValid: hornRes.verification.allValid,
        epistemicTags,
      },
    };
  }
}
