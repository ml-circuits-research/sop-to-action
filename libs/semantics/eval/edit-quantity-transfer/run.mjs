import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { attrFirst, attrValues, formatSop, parseSop, readVal } from '../../../kernel/src/sop.mjs';

const args = process.argv.slice(2);
const flags = args.filter(arg => arg.startsWith('--'));
if (flags.length > 1 || flags.some(flag => !['--review', '--check-candidate'].includes(flag))) {
  throw new Error('Expected at most one mode: --review or --check-candidate');
}
const positional = args.filter(arg => !arg.startsWith('--'));
if (positional.length > 2) throw new Error('Expected optional root and strategy paths');
const [rootPath, strategyPath] = positional;
const [mode] = flags;
const reviewMode = mode === '--review';
const verifyMode = mode === '--check-candidate';
const root = rootPath ? new URL('./', pathToFileURL(rootPath + '/')) : new URL('../../../../', import.meta.url);
const { createStageRunner } = await import(new URL('libs/evaluation/runner.mjs', root));
const strategies = strategyPath ? await import(pathToFileURL(strategyPath))
  : verifyMode ? await import(new URL('libs/semantics/src/strategies/edit-quantity.mjs', root)) : {};
const runner = createStageRunner({ stageStrategies: strategies.editQuantityStrategies ?? {} });
const { digest, cases } = JSON.parse(readFileSync(new URL('./panel.json', import.meta.url), 'utf8'));
const hash = text => createHash('sha256').update(text).digest('hex');
if (hash(JSON.stringify(cases)) !== digest) {
  throw new Error('Frozen circuit panel digest mismatch');
}

const reviewIds = new Set([
  'imperative-deictic/fewer', 'modal-deictic/less', 'explicit-text-operand/fewer', 'body-collision/less',
  'modal-deictic/wrong-dimension', 'explicit-text-operand/increase',
  'imperative-deictic/wrong-owner', 'imperative-deictic/missing-source',
]);
const reviewCases = [];
const reviewId = id => hash('edit-quantity-review-v1/' + id).slice(0, 16);

function reviewMaterial(id, input, receipt) {
  const execution = receipt.execution;
  const requestIds = new Set(parseSop(input).map(wire => wire.id));
  const byId = new Map(execution.initial.map(wire => [wire.id, wire]));
  const relevant = new Map(execution.initial.filter(wire => wire.type === 'sem.edit_quantity_policy')
    .map(wire => [wire.id, wire]));
  function includeReferences(wire) {
    for (const tokens of Object.values(wire.attrs)) {
      for (const token of tokens) {
        const { kind, v } = readVal(token);
        if (kind !== 'ref' || requestIds.has(v) || relevant.has(v) || !byId.has(v)) continue;
        relevant.set(v, byId.get(v));
        includeReferences(byId.get(v));
      }
    }
  }
  for (const wire of [...relevant.values(), ...execution.outputs]) includeReferences(wire);
  const context = formatSop([...relevant.values()]);
  const output = formatSop(execution.outputs);
  return {
    caseId: reviewId(id),
    stage: 'syntax_to_semantics',
    catalogHash: receipt.catalogDigest,
    circuitHash: hash(JSON.stringify([context, input, output])),
    context, request: input, output,
  };
}

function inspect(caseData, outputs, visible) {
  const { input, expected } = caseData;
  const evidence = outputs.filter(wire => wire.type === 'sem.edit_quantity_constraint');
  const directives = outputs.filter(wire => wire.type === 'sem.supplied_directive');
  const original = new Map(parseSop(input).map(wire => [wire.id, wire]));
  const observed = new Map(visible.map(wire => [wire.id, wire]));
  const get = (wire, key) => attrFirst(wire, key);
  const exact = (wire, key, value) => value !== undefined
    && attrValues(wire, key).length === 1 && get(wire, key) === value;
  const candidate = evidence.length === 1 ? evidence[0] : undefined;
  const directive = directives.length === 1 ? directives[0] : undefined;
  const turn = original.get(get(directive, 'turn'));
  const passage = original.get(get(directive, 'passage'));
  const action = original.get(get(directive, 'clause'));
  const text = get(turn, 'text');
  const boundary = Number(get(passage, 'directive_end'));

  function exactSlice(node) {
    const start = Number(get(node, 'start'));
    const end = Number(get(node, 'end'));
    const content = get(node, 'text');
    return typeof text === 'string' && typeof content === 'string'
      && Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start
      && end <= text.length && text.slice(start, end) === content;
  }
  function ownedSpan(span, owner, field) {
    if (span?.type !== 'turn.lexical_span' || !owner) return false;
    const value = get(owner, field);
    return exact(span, 'turn', turn?.id) && exact(span, 'source', owner.id)
      && exact(span, 'field', field) && exact(span, 'occurrence', '1')
      && exact(owner, field, value) && exact(span, 'text', value)
      && exactSlice(span) && Number(get(span, 'end')) <= boundary
      && [...original.values()].filter(w => w.type === 'turn.lexical_span'
        && get(w, 'turn') === turn.id && get(w, 'source') === owner.id
        && get(w, 'field') === field && get(w, 'occurrence') === '1').length === 1;
  }

  const envelope = observed.get(get(directive, 'envelope'));
  const verb = get(action, 'verb')?.toLowerCase();
  const sourceOperation = Boolean(directive && turn?.type === 'turn.input' && passage?.type === 'turn.passage'
    && action?.type === 'syntax.clause' && exact(passage, 'turn', turn.id)
    && exact(passage, 'boundary', envelope?.id)
    && envelope?.type === 'nlu.source_envelope' && exact(envelope, 'purpose', 'edit')
    && exact(envelope, 'directive_role', 'affirmative_operation')
    && attrValues(envelope, 'verb').includes(verb) && exact(directive, 'verb', verb)
    && attrValues(action, 'negation').length === 0 && attrValues(directive, 'pending_coordination').length === 0
    && Number.isInteger(boundary) && boundary > 0 && boundary < Number(get(passage, 'start'))
    && /^[:?\r\n][ \t\r\n]*$/u.test(text.slice(boundary, Number(get(passage, 'start'))))
    && Number(get(passage, 'end')) === text.length && exactSlice(passage)
    && ownedSpan(original.get(get(directive, 'verb_span')), action, 'verb'));

  const binding = Boolean(candidate && expected && Object.entries(expected)
    .every(([slot, value]) => exact(candidate, slot, value)));
  const sourceBound = binding && sourceOperation && exact(candidate, 'directive', directive.id)
    && exact(candidate, 'action', action.id) && exact(candidate, 'turn', turn.id)
    && exact(candidate, 'passage', passage.id);
  const target = original.get(get(candidate, 'target'));
  const quantity = original.get(get(candidate, 'quantity'));
  const relation = original.get(get(candidate, 'relation'));
  const roleOwnership = Boolean(sourceBound && target?.type === 'syntax.nominal' && quantity?.type === 'syntax.nominal'
    && target.id !== quantity.id && relation?.type === 'syntax.relation'
    && exact(action, 'complement', target.id) && exact(relation, 'from', action.id)
    && exact(relation, 'to', quantity.id) && attrValues(relation, 'negation').length === 0
    && attrValues(relation, 'attachment').length === 0
    && [...original.values()].filter(w => w.type === 'syntax.relation').length === 1
    && [...original.values()].filter(w => w.type === 'syntax.clause').length === 1
    && [...original.values()].every(w => w.type !== 'syntax.nominal'
      || [target.id, quantity.id, ...attrValues(directive, 'listener')].includes(w.id)));

  const policy = observed.get(get(candidate, 'policy'));
  const typedPolicy = Boolean(roleOwnership && policy?.type === 'sem.edit_quantity_policy'
    && exact(policy, 'direction', expected.direction) && exact(policy, 'unit', expected.unit)
    && exact(policy, 'marker', get(relation, 'marker')?.toLowerCase())
    && exact(policy, 'unit_surface', get(quantity, 'head')?.toLowerCase())
    && attrValues(policy, 'degree').includes(get(quantity, 'dependent')?.toLowerCase()));
  const spanRoles = [['target_span', target, 'head'], ['marker_span', relation, 'marker'],
    ['degree_span', quantity, 'dependent'], ['unit_span', quantity, 'head']];
  const linked = spanRoles.map(([slot]) => original.get(get(candidate, slot)));
  const lexicalCustody = typedPolicy && linked.every((span, index) => {
    const [, owner, field] = spanRoles[index];
    if (!ownedSpan(span, owner, field)) return false;
    if (index === 0) return true;
    const previous = linked[index - 1];
    const previousEnd = Number(get(previous, 'end'));
    const start = Number(get(span, 'start'));
    return previousEnd < start && /^[ \t]+$/u.test(text.slice(previousEnd, start))
      && Number(get(previous, 'last')) + 1 === Number(get(span, 'first'));
  }) && /^[ \t]*$/u.test(text.slice(Number(get(linked.at(-1), 'end')), boundary));

  return { sourceOperation, bindings: binding, sourceBound, roleOwnership, typedPolicy, lexicalCustody,
    outputCount: evidence.length, passed: expected ? lexicalCustody : evidence.length === 0 };
}

function check(caseData) {
  const { id, family, input, expected } = caseData;
  const receipt = runner.run({
    id, stage: 'syntax_to_semantics', family, input, resultPolicy: 'exploration', variants: [],
  }, { captureExecution: true });
  const assessment = inspect(caseData, receipt.execution?.outputs ?? [], receipt.execution?.wires ?? []);
  const passed = receipt.passed && assessment.passed;
  if ((reviewMode || verifyMode) && passed && reviewIds.has(id)) reviewCases.push(reviewMaterial(id, input, receipt));
  return { id, family, positive: expected !== null, evaluated: receipt.passed, ...assessment, passed,
    ...(receipt.error && { error: receipt.error }) };
}

const rows = cases.map(check);
const grouped = Map.groupBy(rows, ({ family }) => family);
const counts = items => ({
  positive: items.filter(row => row.positive).length,
  positivePassed: items.filter(row => row.positive && row.passed).length,
  positiveSourceOperation: items.filter(row => row.positive && row.sourceOperation).length,
  controls: items.filter(row => !row.positive).length,
  safeControls: items.filter(row => !row.positive && row.passed).length,
  falseClaims: items.filter(row => !row.positive && row.outputCount > 0).length,
  errors: items.filter(row => !row.evaluated).length,
});
function requireReviewReady() {
  const failures = rows.filter(row => !row.passed).map(row => row.id);
  if (failures.length || reviewCases.length !== reviewIds.size) {
    throw new Error('Independent symbolic checks did not pass: ' + failures.join(', '));
  }
}

function verifySavedReview() {
  const packetText = readFileSync(new URL('./review-packet.json', import.meta.url), 'utf8');
  const packet = JSON.parse(packetText);
  const review = JSON.parse(readFileSync(new URL('./review-sol.json', import.meta.url), 'utf8'));
  const stage = 'syntax_to_semantics';
  const digestPattern = /^[a-f0-9]{64}$/u;
  const expectedReview = new Map(cases.filter(row => reviewIds.has(row.id)).map(row => [reviewId(row.id), row]));
  const current = new Map(reviewCases.map(row => [row.caseId, row]));
  const require = (pass, message) => {
    if (!pass) throw new Error('Invalid saved review: ' + message);
  };

  require(packet.stage === stage && review.stage === stage, 'wrong stage');
  require(review.packetSha256 === hash(packetText), 'packet SHA-256 mismatch');
  require(typeof review.judgeModel === 'string' && review.judgeModel.trim().length > 0, 'missing judge');
  require(typeof review.machineCheckableCriterion === 'string'
    && review.machineCheckableCriterion.trim().length > 0, 'missing review criterion');
  require(Array.isArray(packet.cases) && packet.cases.length === expectedReview.size, 'packet inventory');
  require(Array.isArray(review.judgments) && review.judgments.length === expectedReview.size, 'judgment inventory');
  const historical = new Map();
  for (const row of packet.cases) {
    const expected = expectedReview.get(row.caseId);
    require(expected && !historical.has(row.caseId), 'unknown or duplicate packet case ' + row.caseId);
    require(row.stage === stage && row.request === expected.input, 'stage or request mismatch ' + row.caseId);
    require(digestPattern.test(row.catalogHash), 'invalid catalog digest ' + row.caseId);
    require(typeof row.context === 'string' && typeof row.output === 'string'
      && row.circuitHash === hash(JSON.stringify([row.context, row.request, row.output])),
    'incorrect circuit digest ' + row.caseId);
    const outputs = parseSop(row.output);
    const visible = [...parseSop(row.context), ...parseSop(row.request), ...outputs];
    require(inspect(expected, outputs, visible).passed, 'archived circuit fails symbolic checks ' + row.caseId);
    historical.set(row.caseId, row);
  }
  require(new Set(packet.cases.map(row => row.catalogHash)).size === 1, 'mixed historical catalogs');
  const dispositions = new Map();
  for (const row of review.judgments) {
    require(historical.has(row.caseId) && !dispositions.has(row.caseId), 'unknown or duplicate judgment ' + row.caseId);
    require(['approve', 'reject'].includes(row.judgment), 'invalid disposition ' + row.caseId);
    require(typeof row.reason === 'string' && row.reason.trim().length > 0, 'missing reason ' + row.caseId);
    require(Number.isInteger(row.score) && row.score >= 1 && row.score <= 5, 'invalid score ' + row.caseId);
    dispositions.set(row.caseId, row.judgment);
  }
  require([...dispositions.values()].every(value => value === 'approve'), 'one or more archived judgments reject');

  const snapshots = [...historical].map(([caseId, row]) => {
    const replay = current.get(caseId);
    const sameCatalog = replay.catalogHash === row.catalogHash;
    const sameCircuit = replay.circuitHash === row.circuitHash;
    require(!sameCatalog || sameCircuit, 'circuit drift under the same catalog ' + caseId);
    return { caseId, disposition: dispositions.get(caseId), sameCatalog, sameCircuit };
  });
  return {
    state: snapshots.every(row => row.sameCatalog && row.sameCircuit) ? 'current' : 'stale',
    packetSha256: review.packetSha256,
    historicalCatalogHash: packet.cases[0].catalogHash,
    currentCatalogHash: reviewCases[0].catalogHash,
    historicalApprovals: dispositions.size,
    reviewedCurrentCases: snapshots.filter(row => row.sameCatalog && row.sameCircuit).length,
    cases: snapshots,
  };
}

const report = { digest, stage: 'syntax_to_semantics', ...counts(rows),
  families: Object.fromEntries([...grouped].map(([family, entries]) => [family, counts(entries)])),
  cases: rows };
if (reviewMode) {
  requireReviewReady();
  reviewCases.sort((a, b) => a.caseId.localeCompare(b.caseId));
  console.log(JSON.stringify({
    stage: 'syntax_to_semantics',
    instructions: 'For each ID separately assess whether the actual semantic circuit faithfully retains the exact admitted source, operation and role ownership. A comparative word decrease may be bound only when source and scope support it. Check linked lexical spans and distinguish an explicit comparative from any invented count, edit or reply. For invalid dimension, direction, owner or missing source, withholding this constraint can be correct. Review only the semantic phase. Return accept or reject with one concrete reason for each case; reject unsupported claims and report ambiguity.',
    cases: reviewCases,
  }, null, 2));
} else if (verifyMode) {
  requireReviewReady();
  console.log(JSON.stringify({ ...report, review: verifySavedReview() }, null, 2));
} else {
  console.log(JSON.stringify(report, null, 2));
}
