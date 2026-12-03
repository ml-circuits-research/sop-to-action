import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { digest } from '../../../../eval/external/sample.mjs';
import { loadNaturalDialogues } from './inputs.mjs';
import { Circuit } from '../../../../src/core/circuit.mjs';
import { attrFirst, attrValues, formatSop, parseSop } from '../../../../src/core/sop.mjs';
import { mergeWireDefaults } from '../../../../src/core/wire-context.mjs';
import { lexicalSpans } from '../../../../src/nlu/lexical-spans.mjs';
import { verifySourceEnvelope } from '../../../../src/nlu/source-envelope.mjs';
import { compileWireProgram } from '../../../../src/runtime/program.mjs';

const root = new URL('../../../../', import.meta.url);
const cohorts = ['fixed', 'wb', 'wildchat1', 'wildchat2', 'fresh'];
const stageNames = ['source_analysis', 'syntax_to_semantics'];
const cache = new URL('.cache/natural-dialogues/', root);
const add = (buckets, key, n = 1) => { buckets[key] = (buckets[key] ?? 0) + n; };
const byType = (wires, type) => wires.filter(w => w.type === type);
const attr = (wire, field) => wire && attrFirst(wire, field);
const distinct = values => [...new Set(values)].sort();
const hash = value => digest(JSON.stringify(value));
const brief = outputs => ({ outputCount: outputs.length, outputTypes: distinct(outputs.map(w => w.type)) });

function makeRunner() {
  const { validator, program, strategies } = compileWireProgram(null);
  const stages = program.slice(0, 2);
  assert.deepEqual(stages.map(({ stage }) => stage.name), stageNames);
  const fingerprints = Object.fromEntries(stages.map(({ stage, fingerprint }) => [stage.name, fingerprint]));
  function run({ text, parse }) {
    const syntax = parseSop(parse.sop || '');
    assert.ok(syntax.every(w => w.type.startsWith('syntax.')));
    assert.ok(validator.validate(syntax, { strictUnknownTypes: true }).ok);
    const initial = new Circuit();
    // Mirror runtime/program.mjs: a fresh conversation starts at turn 1 with no carried wires.
    const context = initial.makeWire('turn.context', 'turn.context', { number: 1 });
    const turn = initial.makeWire('turn.input', 'turn.input', { text }, { text: 'string' });
    let wires = [...syntax, turn, context];
    if (parse.admission !== undefined) {
      const admitted = verifySourceEnvelope(text, parse.admission);
      assert.ok(admitted, 'Snapshot admission must match the source text');
      wires.push(initial.makeWire('turn.passage', 'turn.passage', {
        turn: turn.id, boundary: admitted.boundary, directive_end: admitted.directiveEnd,
        ...(admitted.markerStart !== undefined && { marker_start: admitted.markerStart, marker_end: admitted.markerEnd }),
        start: admitted.passageStart, end: admitted.passageEnd, text: text.slice(admitted.passageStart, admitted.passageEnd),
      }, { turn: 'ref', boundary: 'string', text: 'string' }));
    }
    const directive = parse.admission ? text.slice(0, parse.admission.directiveEnd) : text;
    wires.push(...lexicalSpans(turn.id, directive, parse.sop));
    assert.equal(new Set(wires.map(w => w.id)).size, wires.length);
    const executions = [];
    for (const { stage, registry, defaults, limits } of stages) {
      const input = mergeWireDefaults(wires, defaults);
      const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
      const execution = strategies.execute({ input, stage, registry, options: { schemas, ...limits } });
      executions.push(execution);
      wires = execution.wires;
      if (execution.status !== 'quiescent') break;
    }
    return { executions, syntax, turn };
  }
  return { run, fingerprints };
}

function inspect(text, { executions, syntax, turn }) {
  const source = executions[0];
  const semantic = executions[1];
  const outputs = semantic?.outputs ?? [];
  const wires = semantic?.wires ?? [];
  const index = new Map(wires.map(w => [w.id, w]));
  const wire = (owner, slot) => index.get(attr(owner, slot));
  const normalized = value => value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ');
  const exactSpan = span => {
    if (span?.type !== 'turn.lexical_span' || attr(span, 'turn') !== turn.id) return false;
    const start = Number(attr(span, 'start'));
    const end = Number(attr(span, 'end'));
    return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start
      && end <= text.length && attr(span, 'text') === text.slice(start, end);
  };
  const flags = new Set();
  const mentions = [];
  for (const mention of byType(outputs, 'sem.mention')) {
    const span = wire(mention, 'span');
    const form = wire(mention, 'form');
    const nominal = wire(mention, 'nominal');
    const role = attr(mention, 'role');
    const token = attr(mention, 'token');
    const exact = exactSpan(span);
    const provenance = exact && nominal?.type === 'syntax.nominal' && form?.type === 'sem.reference_form'
      && attr(mention, 'turn') === turn.id && attr(span, 'source') === nominal.id
      && attr(span, 'field') === attr(form, 'field') && role === attr(form, 'role')
      && normalized(attr(span, 'text')) === normalized(token)
      && attrValues(form, 'token').some(value => normalized(value) === normalized(token));
    if (!exact) flags.add('mention_span_mismatch');
    if (!provenance) flags.add('mention_provenance_mismatch');
    const states = byType(outputs, 'sem.resolution_state').filter(state => attr(state, 'mention') === mention.id);
    if (states.length !== 1) flags.add('mention_state_count');
    for (const state of states) {
      const basis = wire(state, 'basis');
      if (basis?.type !== 'sem.candidate_set' || attr(state, 'turn') !== turn.id || attr(basis, 'turn') !== turn.id
        || attr(basis, 'mention') !== mention.id || attr(basis, 'span') !== span?.id) flags.add('mention_state_basis');
    }
    mentions.push({ role, exact, provenance, sourceType: nominal?.type ?? 'missing',
      spanType: span?.type ?? 'missing', field: attr(span, 'field') ?? 'missing',
      states: states.map(state => attr(state, 'status')) });
  }
  const roleProvenance = [];
  for (const role of byType(wires, 'ground.application_role')) {
    const anchor = wire(role, 'anchor');
    const spec = wire(role, 'spec');
    const owner = wire(role, 'owner');
    const clause = wire(role, 'clause');
    const frame = wire(role, 'frame');
    const provenance = attr(role, 'turn') === turn.id && owner?.type === 'syntax.nominal'
      && frame?.type === 'sem.action_frame' && clause?.type === 'syntax.clause' && spec?.type === 'sem.action_role_spec'
      && exactSpan(anchor) && attr(anchor, 'source') === owner.id
      && [attr(frame, 'object'), attr(frame, 'marked')].includes(spec.id);
    if (!provenance) flags.add('application_role_provenance_mismatch');
    roleProvenance.push({ role: attr(spec, 'role') ?? 'missing', port: attr(spec, 'port') ?? 'missing', provenance });
  }
  for (const candidate of byType(outputs, 'sem.reference_candidate')) {
    const mention = wire(candidate, 'mention');
    const span = wire(candidate, 'antecedent_span');
    const evidence = wire(candidate, 'evidence');
    const licensed = byType(wires, 'sem.candidate_license').some(rule => attr(rule, 'candidate') === candidate.id
      && attr(rule, 'mention') === mention?.id && attr(rule, 'turn') === turn.id);
    if (attr(candidate, 'origin') !== 'prior_mention' || attr(candidate, 'turn') !== turn.id || !licensed
      || mention?.type !== 'sem.mention' || attr(candidate, 'span') !== attr(mention, 'span')
      || evidence?.type !== 'sem.antecedent_anchor' || !exactSpan(span)
      || attr(span, 'source') !== attr(evidence, 'nominal')
      || Number(attr(span, 'end')) > Number(attr(wire(mention, 'span'), 'start'))) flags.add('reference_candidate_provenance_mismatch');
  }
  if (byType(outputs, 'sem.reference').length || byType(wires, 'session.focus').length) flags.add('unexpected_carried_reference');
  if (semantic?.diagnosticWires.length || source?.diagnosticWires.length) flags.add('stage_diagnostic');
  const independent = outputs.filter(({ type }) => type.startsWith('sem.'));
  const reviewedTypes = new Set(['sem.mention', 'sem.resolution_state', 'sem.reference_site', 'sem.reference_candidate']);
  const facets = distinct(independent.map(w => w.type));
  const stateTypes = distinct(mentions.flatMap(mention => mention.states));
  const bucket = [source, semantic].some(stage => stage?.status !== 'quiescent') ? 'stage_interrupted'
    : flags.size ? 'mechanical_issue'
    : !syntax.length ? 'no_syntax'
    : !outputs.length ? 'empty_output'
    : !facets.length ? 'auxiliary_only'
    : facets.every(type => reviewedTypes.has(type)) ? 'reference_only'
    : 'other_semantic_symbols';
  return { sourceStatus: source?.status ?? 'missing', semanticStatus: semantic?.status ?? 'missing',
    ...brief(outputs), independentCount: independent.length, facets, flags: [...flags].sort(), bucket, mentions,
    stateTypes, roleProvenance,
    outputDigest: digest(formatSop(outputs)), syntaxPresent: syntax.length > 0 };
}

function historicalSummary(cases) {
  const summary = { cases: cases.length, multiTurnCases: 0, turns: 0, firstTurns: 0, laterTurns: 0,
    laterTurnsWithoutSavedInputCircuits: 0, prefixesMissingHistoricalAssistantText: 0, stages: {} };
  for (const { rows } of cases) {
    if (rows.length > 1) summary.multiTurnCases++;
    let missingAssistant = false;
    for (const [index, { historical, assistant }] of rows.entries()) {
      summary.turns++;
      if (index) {
        summary.laterTurns++;
        summary.laterTurnsWithoutSavedInputCircuits++;
        if (missingAssistant) summary.prefixesMissingHistoricalAssistantText++;
      } else summary.firstTurns++;
      missingAssistant ||= assistant === null;
      for (const stageName of stageNames) {
        const stage = historical.find(stage => stage.name === stageName);
        const tally = summary.stages[stageName] ??= { statuses: {}, missingTypeLists: 0, empty: 0, nonempty: 0, types: {} };
        add(tally.statuses, stage?.status ?? 'missing');
        if (!Array.isArray(stage?.outputTypes)) tally.missingTypeLists++;
        if (stage?.outputCount === 0) tally.empty++;
        if (stage?.outputCount > 0) tally.nonempty++;
        for (const type of stage?.outputTypes ?? []) add(tally.types, type);
      }
    }
  }
  return summary;
}

function firstSummary(rows) {
  const summary = { replayed: rows.length, sourceStatuses: {}, semanticStatuses: {}, buckets: {}, flags: {},
    outputTypes: {}, independentTypes: {}, mentions: 0, exactMentionSpans: 0, attestedMentionRoles: 0, mentionRoles: {},
    spanTypes: {}, mentionSourceTypes: {}, mentionFields: {}, resolutionStates: {}, roleProvenance: {},
    anyStageOutput: 0, anyIndependentSymbol: 0, independentSymbols: 0, historicalAgreement: 0,
    mechanicallyEligible: 0, manuallyScored: 0, unscored: rows.length };
  for (const row of rows) {
    const { result } = row;
    add(summary.sourceStatuses, result.sourceStatus);
    add(summary.semanticStatuses, result.semanticStatus);
    add(summary.buckets, result.bucket);
    for (const flag of result.flags) add(summary.flags, flag);
    for (const type of result.outputTypes) add(summary.outputTypes, type);
    for (const type of result.facets) add(summary.independentTypes, type);
    if (result.outputCount) summary.anyStageOutput++;
    if (result.independentCount) summary.anyIndependentSymbol++;
    summary.independentSymbols += result.independentCount;
    if (row.historicalAgreement) summary.historicalAgreement++;
    if (row.eligible) summary.mechanicallyEligible++;
    for (const mention of result.mentions) {
      summary.mentions++;
      if (mention.exact) summary.exactMentionSpans++;
      if (mention.provenance) summary.attestedMentionRoles++;
      add(summary.mentionRoles, mention.role);
      add(summary.spanTypes, mention.spanType);
      add(summary.mentionSourceTypes, mention.sourceType);
      add(summary.mentionFields, mention.field);
      for (const state of mention.states) add(summary.resolutionStates, state);
    }
    for (const { role, port, provenance } of result.roleProvenance) {
      add(summary.roleProvenance, role + '/' + port + '/' + (provenance ? 'attested' : 'mismatch'));
    }
  }
  return summary;
}

const { conversations, occurrences, bindings, duplicateDifferences } = await loadNaturalDialogues();
const { run, fingerprints } = makeRunner();
const openings = [];
for (const conversation of conversations) {
  const [first] = conversation.rows;
  const execution = run(first);
  const result = inspect(first.text, execution);
  const historicalAgreement = stageNames.every((name, offset) => {
    const observed = execution.executions[offset];
    const saved = first.historical.find(({ name: stage }) => stage === name);
    return observed && saved && observed.status === saved.status
      && hash(brief(observed.outputs)) === hash({ outputCount: saved.outputCount, outputTypes: saved.outputTypes });
  });
  openings.push({ key: conversation.key, cohorts: conversation.cohorts, textDigest: digest(first.text),
    parseDigest: hash(first.parse), result, historicalAgreement,
    eligible: result.sourceStatus === 'quiescent' && result.semanticStatus === 'quiescent' && result.syntaxPresent
      && !result.flags.length && historicalAgreement });
}

const overlap = {};
for (const { cohorts } of conversations) add(overlap, cohorts.join('+'));
const matchingConversationTexts = conversations.length - new Set(conversations.map(({ rows }) => hash(rows.map(row => row.text)))).size;
const grouped = (data, summarize) => Object.fromEntries(cohorts.map(cohort => [cohort, summarize(data.filter(row => row.cohorts.includes(cohort)))]));
const external = new Set(conversations.filter(({ pool }) => pool !== 'fixed').map(({ key }) => key));
const report = { bindings, fingerprints, overlap, duplicateDifferences,
  duplicateFullTextSequencesBeyondCaseIdentity: matchingConversationTexts,
  recordedTurns: Object.values(bindings).reduce((total, binding) => total + binding.turns, 0),
  historical: { distinct: historicalSummary(conversations), externalOnly: historicalSummary(conversations.filter(row => external.has(row.key))),
    byCohort: grouped(occurrences, historicalSummary) },
  firstTurn: { distinct: firstSummary(openings), externalOnly: firstSummary(openings.filter(row => external.has(row.key))),
    byCohort: grouped(openings, firstSummary) } };

mkdirSync(cache, { recursive: true, mode: 0o700 });
writeFileSync(new URL('openings.json', cache), JSON.stringify(openings, null, 2) + '\n', { mode: 0o600 });
console.log(JSON.stringify(report, null, 2));
