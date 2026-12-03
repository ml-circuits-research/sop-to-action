import { readFileSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { parseGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { preflightGraphRules } from '../../../kernel/src/graph-rule-preflight.mjs';
import { attrFirst, parseSop } from '../../../kernel/src/sop.mjs';
import { executeWaves } from '../../../kernel/src/wave-executor.mjs';

const read = file => readFileSync(new URL('../../../../knowledge/stages/relation-evidence/' + file, import.meta.url), 'utf8');
export const referenceEvidenceWorlds = Object.freeze(['lexicon.sop', 'demand.sop', 'resolve.sop'].map(read));
const [lexiconSource, demandSource, resolutionSource] = referenceEvidenceWorlds;
const lexicon = parseSop(lexiconSource);
const demandRules = parseGraphRules(demandSource);
const resolutionRules = parseGraphRules(resolutionSource);
const edgeBudget = 16;
const { makeWire } = new Circuit();

export function preflightReferenceEvidence(stage, schemaValidator) {
  const check = schemaValidator.validate(lexicon, { strictUnknownTypes: true });
  if (!check.ok) throw new Error('Invalid relation lexicon: ' + JSON.stringify(check.violations[0]));
  preflightGraphRules(demandRules, stage, { schemaValidator, world: 'relation-evidence/demand.sop' });
  preflightGraphRules(resolutionRules, stage, { schemaValidator, world: 'relation-evidence/resolve.sop' });
}

function lookupRegistry(store) {
  return new Map([['relation.lookup', {
    execute([demand], request) {
      const label = attrFirst(request, 'label');
      const predicate = attrFirst(demand, 'predicate');
      const namespace = attrFirst(demand, 'namespace');
      const source = attrFirst(demand, 'source');
      if (demand?.type !== 'relation.demand' || demand.id !== attrFirst(request, 'demand')
          || ![label, predicate, namespace, source].every(value => typeof value === 'string' && value.trim())) {
        throw new Error('Invalid bounded graph lookup ' + request.id);
      }
      const available = store?.graphAvailable;
      const terms = available ? store.resolve(label, 2, namespace, 'prefix') : [];
      let status;
      let edges = [];
      if (!available) status = 'unavailable';
      else if (!terms.length) status = 'unmatched_label';
      else if (terms.length > 1) status = 'ambiguous_label';
      else {
        edges = store.neighbors(terms[0], { predicate, source, limit: edgeBudget + 1 });
        status = edges.length > edgeBudget ? 'budget_exceeded' : 'resolved';
        if (status === 'budget_exceeded') edges = [];
      }
      const receipt = makeWire(request.id + '.receipt', 'relation.receipt', {
        request: request.id, status, subject: terms.length === 1 ? terms[0] : undefined,
        edge: edges.map(edge => edge.id),
      }, { request: 'ref', subject: 'string', edge: 'ref' });
      return { add: [receipt], publish: edges };
    },
  }]]);
}

function evaluate(input, store, { publishEligibleOnly = false } = {}) {
  const plan = runGraphProgram([...input, ...lexicon], demandRules);
  const eligible = new Set(plan.wires.filter(wire => wire.type === 'relation.role').map(wire => attrFirst(wire, 'scope')));
  const eligibleWire = wire => {
    if (wire.type === 'relation.scope') return eligible.has(wire.id);
    if (wire.type === 'relation.block' || wire.type === 'relation.candidate') {
      return eligible.has(attrFirst(wire, 'scope'));
    }
    return true;
  };
  const planned = publishEligibleOnly ? plan.wires.filter(eligibleWire) : plan.wires;
  const read = executeWaves(planned, lookupRegistry(store), { maxWaves: 1, maxFirings: 2000, scope: 'reference_evidence' });
  if (read.status !== 'quiescent') throw new Error('Interrupted relation evidence lookup: ' + read.status);
  const resolved = runGraphProgram(read.wires, resolutionRules);
  return { wires: resolved.wires, evidence: { planning: plan.firings, retrieval: read.waves, resolution: resolved.firings } };
}

export function analyzeRelationEvidence(input, store) {
  return new Circuit(evaluate(input, store).wires);
}

export function evaluateReferenceEvidence(input, store) {
  const { wires, evidence } = evaluate(input, store, { publishEligibleOnly: true });
  if (!wires.some(wire => wire.type === 'relation.role')) return { add: [] };
  const initial = new Set(input.map(wire => wire.id));
  const demandedLexemes = new Set(wires.filter(wire => wire.type === 'relation.demand')
    .map(wire => attrFirst(wire, 'lexeme')));
  const added = wires.filter(wire => !initial.has(wire.id)
    && (wire.type !== 'relation.lexeme' || demandedLexemes.has(wire.id)));
  return {
    add: added.filter(wire => wire.type !== 'exec.receipt' && wire.type !== 'kb.edge'),
    publish: added.filter(wire => wire.type === 'kb.edge'),
    evidence,
  };
}
