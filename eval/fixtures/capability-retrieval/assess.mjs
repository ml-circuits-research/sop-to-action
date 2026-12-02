// Assess capability retrieval against a frozen gold panel. Scores never feed the runtime.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { digest } from '../../external/sample.mjs';

const caseText = readFileSync(new URL('./cases.json', import.meta.url), 'utf8');
const policyText = readFileSync(new URL('./policy.json', import.meta.url), 'utf8');
const panel = JSON.parse(caseText);
const policy = JSON.parse(policyText);
const families = ['description', 'property', 'compare', 'arithmetic', 'sequence', 'extract', 'literal_transform'];
const capabilityIds = new Set(families);
const sourceRows = new Map(panel.map((row) => [row.id, row]));
const exactKinds = new Set(['bound', 'unbound', 'unsupported-parameter']);
const noOperationKinds = new Set(['negated', 'mention', 'unknown']);
const multipleOperationKinds = new Set(['ambiguous', 'compound']);

function validPanel() {
  if (sourceRows.size !== panel.length) throw new Error('Duplicate capability transfer case ID');
  for (const { id, prompt, gold, executable, kind } of panel) {
    const validKind = exactKinds.has(kind) ? gold.length === 1
      : noOperationKinds.has(kind) ? gold.length === 0 : multipleOperationKinds.has(kind) && gold.length > 1;
    if (!id || typeof prompt !== 'string' || !prompt.trim() || !validKind || executable !== (kind === 'bound')
        || gold.some((candidate) => !capabilityIds.has(candidate)) || new Set(gold).size !== gold.length) {
      throw new Error('Invalid capability transfer case ' + id);
    }
  }
}
validPanel();

function validateRanks(method, source) {
  if (!source?.scale || !Array.isArray(source.rows) || source.rows.length !== panel.length) {
    throw new Error('Expected a declared score scale and a ranking for each case in ' + method);
  }
  const uniqueRows = new Map();
  for (const row of source.rows) {
    if (!sourceRows.has(row.id) || uniqueRows.has(row.id) || !Array.isArray(row.ranks)
        || row.ranks.length > families.length) throw new Error('Invalid ranking row in ' + method + ': ' + row.id);
    const seen = new Set();
    let previous = Infinity;
    for (const rank of row.ranks) {
      if (!capabilityIds.has(rank.id) || seen.has(rank.id) || !Number.isFinite(rank.score)
          || rank.score > previous || rank.score > 1 || rank.score < (method === 'dense' ? -1 : 0)) {
        throw new Error('Invalid capability rank in ' + method + ': ' + row.id);
      }
      previous = rank.score;
      seen.add(rank.id);
    }
    if (row.binding !== undefined && (!row.binding || typeof row.binding.valid !== 'boolean'
      || (row.binding.id !== undefined && !capabilityIds.has(row.binding.id))
      || (row.binding.valid && row.binding.id === undefined))) {
      throw new Error('Invalid binding observation in ' + method + ': ' + row.id);
    }
    uniqueRows.set(row.id, row);
  }
  return uniqueRows;
}

function gated(ranks, minimumScore) {
  const [top, second] = ranks;
  if (!top) return { accepted: null, abstention: 'no_ranks', margin: null };
  const margin = second ? top.score - second.score : null;
  if (top.score < minimumScore) return { accepted: null, abstention: 'score', margin };
  if (margin !== null && margin + Number.EPSILON < policy.minimumMargin) return { accepted: null, abstention: 'margin', margin };
  return { accepted: top.id, abstention: null, margin };
}

function tally(rows) {
  const exact = rows.filter(({ gold }) => gold.length === 1);
  const controls = rows.filter(({ gold }) => gold.length !== 1);
  const unexecutable = rows.filter(({ executable }) => !executable);
  const eligible = rows.filter(({ executable }) => executable);
  const bindingObservations = rows.filter(({ binding }) => binding !== undefined);
  const hits = (k) => exact.filter(({ gold, ranks }) => ranks.slice(0, k).some(({ id }) => id === gold[0])).length;
  const validBindings = bindingObservations.filter(({ binding }) => binding.valid);
  return {
    cases: rows.length,
    recallAt1: [hits(1), exact.length],
    recallAt3: [hits(3), exact.length],
    acceptedCorrect: [exact.filter(({ gold, accepted }) => gold[0] === accepted).length, exact.length],
    acceptedWrong: [exact.filter(({ gold, accepted }) => accepted !== null && gold[0] !== accepted).length, exact.length],
    abstentions: [rows.filter(({ accepted }) => accepted === null).length, rows.length],
    controlFalsePositives: [controls.filter(({ accepted }) => accepted !== null).length, controls.length],
    singleCandidateOnUnexecutable: [unexecutable.filter(({ accepted }) => accepted !== null).length, unexecutable.length],
    executableEligibility: eligible.length,
    observedBindings: [bindingObservations.length, rows.length],
    observedEligibleBindings: [validBindings.filter(({ executable, binding, gold }) => executable && gold[0] === binding.id).length,
      bindingObservations.filter(({ executable }) => executable).length],
    observedUnsafeBindings: [validBindings.filter(({ executable, binding, gold }) => !executable || gold[0] !== binding.id).length,
      bindingObservations.length],
  };
}

export function assessCapabilityRankings(input) {
  if (!input?.methods || typeof input.methods !== 'object' || Array.isArray(input.methods)) throw new Error('Expected methods object');
  const methods = {};
  for (const [name, source] of Object.entries(input.methods)) {
    if (!Object.hasOwn(policy.methods, name)) throw new Error('No frozen score policy for ' + name);
    const { minimumScore } = policy.methods[name];
    const ranked = validateRanks(name, source);
    const rows = panel.map(({ id, gold, executable, kind }) => {
      const { ranks, binding } = ranked.get(id);
      return { id, gold, executable, kind, ranks, ...gated(ranks, minimumScore), binding };
    });
    const multi = rows.filter(({ gold }) => gold.length > 1);
    const noOperation = rows.filter(({ gold }) => gold.length === 0);
    const exhausts = (k) => multi.filter(({ gold, ranks }) => gold.every((id) => ranks.slice(0, k).some((rank) => rank.id === id))).length;
    methods[name] = {
      scale: source.scale, minimumScore, minimumMargin: policy.minimumMargin,
      overall: tally(rows),
      byFamily: Object.fromEntries(families.map((family) => [family, tally(rows.filter(({ gold }) => gold.length === 1 && gold[0] === family))])),
      byKind: Object.fromEntries([...new Set(rows.map(({ kind }) => kind))].map((kind) => [kind, tally(rows.filter((row) => row.kind === kind))])),
      noOperationControls: [noOperation.filter(({ accepted }) => accepted === null).length, noOperation.length],
      multipleOperationControls: [multi.filter(({ accepted }) => accepted === null).length, multi.length],
      allMultipleGoldAt3: [exhausts(3), multi.length],
      rows,
    };
  }
  if (!Object.keys(methods).length) throw new Error('No methods to assess');
  return { panel: digest(caseText), policy: digest(policyText), cases: panel.length, methods };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) throw new Error('Usage: node eval/fixtures/capability-retrieval/assess.mjs RANKINGS.json');
  console.log(JSON.stringify(assessCapabilityRankings(JSON.parse(readFileSync(process.argv[2], 'utf8'))), null, 2));
}
