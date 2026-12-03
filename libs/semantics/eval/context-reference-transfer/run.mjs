import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst, attrValues, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { mergeWireDefaults } from '../../../kernel/src/wire-context.mjs';
import { executeWireStage } from '../../../kernel/src/wire-stages.mjs';
import { loadStageCases } from '../../../evaluation/markdown.mjs';
import { runStageCorpus } from '../../../evaluation/run.mjs';
import { compileWireProgram } from '../../../../src/runtime/program.mjs';

const stageName = 'syntax_to_semantics';
const selectionTypes = new Set(['sem.reference_rank', 'sem.reference_decision']);
const policyTypes = new Set(['sem.reference_policy', 'sem.reference_preference']);
const args = new Set(process.argv.slice(2));
const baselineOnly = args.has('--baseline-only');
const packet = args.has('--packet');
if ([...args].some(arg => !['--baseline-only', '--packet'].includes(arg)) || (baselineOnly && packet)) {
  throw new Error('Expected at most one of --baseline-only and --packet');
}

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const source = read('./inputs.json');
const sha256 = createHash('sha256').update(source).digest('hex');
assert.equal(sha256, read('./inputs.sha256').split(' ')[0], 'Frozen input digest changed');
const batch = JSON.parse(source);
const original = loadStageCases()
  .filter(fixture => batch.some(row => row.origin === 'saved' && fixture.id === stageName + '/semantic-reference/' + row.root));
assert.equal(original.length, batch.filter(row => row.origin === 'saved').length);
const savedReport = runStageCorpus(original);
assert.equal(savedReport.failed, 0, JSON.stringify(savedReport.cases.filter(row => !row.passed)));

function configure(stageStrategies) {
  const { validator, program: [{ stage, registry, limits, defaults }] } = compileWireProgram(null, stageName, {
    stageStrategies,
  });
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  return input => {
    const wires = mergeWireDefaults(parseSop(input), defaults);
    const unknownPolicy = wires.some(wire => policyTypes.has(wire.type) && !stage.inputTypes.has(wire.type));
    assert.ok(!unknownPolicy, 'The baseline and candidate must accept the same policy input');
    const result = executeWireStage(wires, stage, registry, { ...limits, schemas });
    assert.equal(result.status, 'quiescent');
    return result;
  };
}

const types = (wires, type) => wires.filter(wire => wire.type === type);
const values = (wire, fields) => fields.map(field => attrFirst(wire, field));
const sorted = array => [...array].sort();
const ids = wires => wires.map(wire => wire.id);
const textAt = (span, turn) => attrFirst(turn, 'text').slice(Number(attrFirst(span, 'start')), Number(attrFirst(span, 'end')));
const legacyOutput = result => result.outputs.filter(wire => !selectionTypes.has(wire.type));

function checkBaseline(example, result) {
  assert.equal(result.outputs.filter(wire => selectionTypes.has(wire.type)).length, 0);
  if (example.candidates) {
    assert.deepEqual(sorted(types(result.outputs, 'sem.reference_candidate').map(wire => attrFirst(wire, 'entity'))),
      sorted(example.candidates), 'frozen candidate surfaces');
  }
}

function checkDecision(example, result) {
  const decisions = types(result.outputs, 'sem.reference_decision');
  const ranks = types(result.outputs, 'sem.reference_rank');
  assert.equal(decisions.length, example.decision ? 1 : 0, 'decision count');
  if (!example.decision) {
    assert.equal(ranks.length, 0, 'rank without a decision');
    return;
  }
  const [decision] = decisions;
  assert.equal(attrFirst(decision, 'status'), example.decision, 'decision status');
  const byId = new Map(result.wires.map(wire => [wire.id, wire]));
  const [turnId, mentionId, basisId, siteId] = values(decision, ['turn', 'mention', 'basis', 'site']);
  const seen = attrValues(decision, 'candidate');
  const turn = byId.get(turnId);
  const mention = byId.get(mentionId);
  const basis = byId.get(basisId);
  const site = byId.get(siteId);
  assert.equal(turn.type, 'turn.input');
  assert.equal(mention.type, 'sem.mention');
  assert.equal(basis.type, 'sem.candidate_set');
  assert.equal(site.type, 'sem.reference_site');
  assert.deepEqual(values(basis, ['turn', 'mention', 'span']), [turnId, mentionId, attrFirst(mention, 'span')]);
  assert.deepEqual(values(site, ['turn', 'mention']), [turnId, mentionId]);
  const [state] = types(result.outputs, 'sem.resolution_state')
    .filter(wire => attrFirst(wire, 'mention') === mentionId);
  assert.equal(attrFirst(state, 'status'), 'ambiguous', 'underlying uncertainty must remain visible');
  assert.equal(attrFirst(state, 'reference'), undefined, 'an assumption must not create a verified reference');
  assert.deepEqual(sorted(seen), sorted(attrValues(basis, 'candidate')), 'all survivors linked to original basis');
  assert.deepEqual(sorted(seen), sorted(attrValues(state, 'candidate')), 'all survivors linked to original state');
  const candidates = seen.map(candidate => byId.get(candidate));
  assert.deepEqual(sorted(candidates.map(candidate => attrFirst(candidate, 'entity'))), sorted(example.candidates));
  const mentionSpan = byId.get(attrFirst(mention, 'span'));
  const spanMatches = span => {
    const [start, end] = values(span, ['start', 'end']).map(Number);
    return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0
      && start < end && end <= attrFirst(turn, 'text').length && textAt(span, turn) === attrFirst(span, 'text');
  };
  const attested = new Set();
  assert.deepEqual(values(mentionSpan, ['turn', 'source', 'text']), [turnId, attrFirst(mention, 'nominal'), attrFirst(mention, 'token')]);
  for (const candidate of candidates) {
    assert.equal(candidate.type, 'sem.reference_candidate');
    assert.deepEqual(values(candidate, ['turn', 'mention', 'span']), [turnId, mentionId, mentionSpan.id]);
    const licenses = types(result.wires, 'sem.candidate_license').filter(license =>
      values(license, ['turn', 'mention', 'candidate']).every((value, index) => value === [turnId, mentionId, candidate.id][index]));
    assert.equal(licenses.length, 1, 'candidate must be genuinely licensed');
    const evidence = byId.get(attrFirst(candidate, 'evidence'));
    if (attrFirst(candidate, 'origin') === 'prior_mention') {
      assert.equal(evidence.type, 'sem.antecedent_anchor');
      const span = byId.get(attrFirst(candidate, 'antecedent_span'));
      assert.deepEqual(values(span, ['turn', 'source']), [turnId, attrFirst(evidence, 'nominal')]);
      assert.ok(Number(attrFirst(span, 'end')) < Number(attrFirst(mentionSpan, 'start')));
      if (spanMatches(mentionSpan) && spanMatches(span)) attested.add(candidate.id);
      if (example.decision !== 'evidence_conflict') assert.ok(spanMatches(span), 'current-turn antecedent must match raw text');
    } else {
      assert.equal(attrFirst(candidate, 'origin'), 'previous_description');
      assert.equal(evidence.type, 'session.focus');
      assert.deepEqual(values(evidence, ['kind', 'relation', 'entity']), ['description', 'description', attrFirst(candidate, 'entity')]);
      assert.ok(attrFirst(evidence, 'result_id'));
      const [context] = types(parseSop(example.input), 'turn.context');
      assert.ok(types(result.wires, 'ground.session_member_available').some(proof =>
        values(proof, ['member', 'source_turn', 'current_turn']).every((value, index) =>
          value === [evidence.id, attrFirst(evidence, 'turn'), attrFirst(context, 'number')][index])));
      if (spanMatches(mentionSpan)) attested.add(candidate.id);
      assert.equal(attrFirst(candidate, 'antecedent_span'), undefined);
    }
  }
  if (example.decision !== 'evidence_conflict') assert.ok(spanMatches(mentionSpan), 'mention must match raw text');
  const policies = types(parseSop(example.input), 'sem.reference_policy');
  assert.ok(policies.length > 0);
  assert.deepEqual(sorted(attrValues(decision, 'policy')), sorted(ids(policies)), 'policy authority');
  assert.deepEqual(sorted(attrValues(decision, 'ranking')), sorted(ids(ranks)), 'ranking references');
  for (const rank of ranks) {
    const [candidateId, preferenceId, policyId, origin, rankValue] = values(rank, ['candidate', 'preference', 'policy', 'origin', 'rank']);
    assert.deepEqual(values(rank, ['turn', 'mention']), [turnId, mentionId]);
    assert.ok(seen.includes(candidateId));
    assert.ok(attested.has(candidateId), 'cannot assign rank to evidence with a mismatched span');
    assert.ok(ids(policies).includes(policyId));
    const preference = byId.get(preferenceId);
    assert.equal(preference.type, 'sem.reference_preference');
    assert.deepEqual(values(preference, ['policy', 'origin', 'rank']), [policyId, origin, rankValue]);
    assert.equal(attrFirst(byId.get(candidateId), 'origin'), origin);
  }
  const selected = attrFirst(decision, 'selected');
  const selectedRank = attrFirst(decision, 'selected_rank');
  if (example.selected) {
    assert.ok(seen.includes(selected));
    assert.equal(attrFirst(byId.get(selected), 'entity'), example.selected, 'selected candidate');
    const chosen = ranks.find(rank => rank.id === selectedRank);
    assert.equal(attrFirst(chosen, 'candidate'), selected);
    assert.equal(ranks.length, seen.length);
    assert.ok(ranks.filter(rank => rank.id !== selectedRank).every(rank =>
      Number(attrFirst(rank, 'rank')) > Number(attrFirst(chosen, 'rank'))), 'winner must be the unique minimum');
  } else {
    assert.equal(selected, undefined);
    assert.equal(selectedRank, undefined);
  }
  if (example.decision === 'evidence_conflict') {
    assert.ok(attested.size < seen.length);
    assert.equal(ranks.length, attested.size, 'retain ranks only for attested competitors');
  }
  if (example.decision === 'policy_conflict') {
    assert.ok(policies.length > 1);
    assert.deepEqual(ranks, [], 'competing policies cannot authorize a rank');
  }
  if (example.decision === 'unranked') {
    assert.ok(attested.size === seen.length);
    assert.ok(ranks.length > 0 && ranks.length < seen.length, 'partial policy must leave competitors unranked');
  }
  if (example.decision === 'tie') {
    assert.equal(ranks.length, seen.length);
    const scores = ranks.map(rank => Number(attrFirst(rank, 'rank')));
    assert.ok(scores.filter(score => score === Math.min(...scores)).length > 1);
  }
}

const runBaseline = configure();
const runCandidate = baselineOnly ? null : configure((await import('../../src/strategies/reference-ranking.mjs'))
  .referenceRankingStrategies);
const failure = [];
const outcomes = [];
const samples = [];
const sampleIds = new Set([
  'competing-topic-does-not-replace-local-over-lexical-renames', 'reversed-precedence', 'equal-precedence',
  'reverse-leaves-two-focus-tied', 'explicit-policy-on-quoted-scope', 'forged-antecedent-offset',
  'new-prepositional-mixed-competition', 'opposing-policies',
]);
for (const example of batch) {
  try {
    const baseline = runBaseline(example.input);
    checkBaseline(example, baseline);
    const candidate = runCandidate?.(example.input);
    if (candidate) {
      assert.deepEqual(legacyOutput(candidate), baseline.outputs, 'legacy wires and candidate IDs');
      checkDecision(example, candidate);
    }
    outcomes.push({
      case: example.id,
      origin: example.origin,
      raw: types(baseline.outputs, 'sem.resolution_state').map(wire => attrFirst(wire, 'status')),
      decision: types(candidate?.outputs ?? [], 'sem.reference_decision').map(wire => attrFirst(wire, 'status')),
    });
    if (candidate && sampleIds.has(example.id)) {
      const rankEvidence = types(candidate.wires, 'sem.antecedent_anchor')
        .concat(types(candidate.wires, 'ground.session_member_available'), types(candidate.wires, 'sem.candidate_license'));
      const candidateFirst = samples.length % 2 === 1;
      const alternatives = [baseline, candidate];
      if (candidateFirst) alternatives.reverse();
      samples.push({
        case: 'Case ' + (samples.length + 1),
        input: example.input,
        provenance: formatSop(rankEvidence),
        alternatives: Object.fromEntries(alternatives.map((result, index) => [
          index === 0 ? 'A' : 'B', formatSop(result.outputs),
        ])),
      });
    }
  } catch (error) {
    failure.push({ case: example.id, error: error.message });
  }
}
if (packet) {
  assert.equal(failure.length, 0, JSON.stringify(failure));
  assert.equal(samples.length, sampleIds.size);
  console.log(JSON.stringify({
    review: 'For each case, evaluate A and B independently against the semantic circuit input. Assess source span, candidate provenance, policy authority, selection or abstention, preserved ambiguity, and unsupported assertions. Explain any error or superiority with wire IDs.',
    inputSha256: sha256,
    cases: samples,
  }, null, 2));
} else {
  console.log(JSON.stringify({ sha256, cases: batch.length, savedPatternsPassed: savedReport.passed, mode: baselineOnly ? 'baseline' : 'comparison', outcomes, failure }, null, 2));
  if (failure.length) process.exitCode = 1;
}
