// Aggregate replay on original English user turns. Assistant turns come from the runtime under test.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { stageProgress } from '../../external/stage-progress.mjs';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';
import { recordingSyntaxReader, replaySyntaxReader, loadSyntaxSnapshot } from '../../external/syntax-snapshot.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const { values } = parseArgs({ options: {
  'story-context': { type: 'boolean' }, 'document-context': { type: 'boolean' },
  select: { type: 'boolean' }, record: { type: 'boolean' }, runtime: { type: 'string', default: root },
} });
if (values['story-context'] && values['document-context']) throw new Error('Select one substituted context');
const seed = 'contextual-artifact-revision-01';
const snapshot = resolve(root, '.cache/artifact-revision/natural.syntax.json');
const shorten = /\b(?:shorten|condense|summari[sz]e|abridge)\s+(?:it|this|that|the (?:above|previous|last))\b|\b(?:make|keep)\s+(?:it|this|that)\s+(?:(?:a (?:little|bit)|much|even)\s+)?(?:shorter|more concise|briefer)\b/iu;
const expand = /\b(?:expand|extend|lengthen|elaborate on)\s+(?:it|this|that|the (?:above|previous|last))\b|\bmake\s+(?:it|this|that)\s+(?:(?:a (?:little|bit)|much|even)\s+)?(?:longer|larger|more detailed)\b/iu;
const { cases, manifestDigest } = readPool('wildchat-1m');
const excludedSeeds = ['general-transfer-01', 'conversation-transfer-02'];
const excluded = new Set(excludedSeeds.flatMap(s => sampleCases(cases, 1, s).map(row => row.id)));
const candidates = [];
let matchingTurns = 0;
for (const row of cases) {
  if (excluded.has(row.id)) continue;
  const matches = [];
  for (const [index, text] of row.turns.entries()) {
    if (index === 0 || text.length > 280 || /[\r\n:]/u.test(text)) continue;
    const matchesShorten = shorten.test(text), matchesExpand = expand.test(text);
    if (matchesShorten === matchesExpand) continue;
    matches.push({ index, direction: matchesShorten ? 'shorten' : 'expand', rank: digest(seed + '/' + row.id + '/' + index) });
  }
  matchingTurns += matches.length;
  const match = matches.sort((a, b) => a.rank.localeCompare(b.rank))[0];
  if (match) candidates.push({ id: row.id, direction: match.direction, turns: row.turns.slice(0, match.index + 1), rank: match.rank });
}
const selected = ['shorten', 'expand'].flatMap(direction => candidates.filter(row => row.direction === direction)
  .sort((a, b) => a.rank.localeCompare(b.rank)).slice(0, 24));
const binding = { pool: 'wildchat-1m', manifestDigest, percent: 100, sampleSeed: seed, nlu: 'brainvss' };
const metadata = { excludedSeeds, manifestDigest, matchingTurns, candidateConversations: candidates.length,
  selected: selected.length, prefixTurns: selected.reduce((n, row) => n + row.turns.length, 0),
  selectionDigest: digest(JSON.stringify(selected.map(row => [row.id, row.turns.length, row.direction]))) };

// Substitute one known producer only for the controlled diagnosis. The follow-up is unmodified.
function controlledProducer() {
  const folder = new URL('../discourse-reference/', import.meta.url);
  const manifest = readFileSync(new URL('cases.json', folder), 'utf8');
  const rows = JSON.parse(manifest);
  const source = loadSyntaxSnapshot(new URL('brainvss.json', folder));
  replaySyntaxReader(source, rows, { pool: 'authored-discourse-reference', manifestDigest: digest(manifest),
    nlu: 'brainvss', percent: 100, sampleSeed: 'discourse-reference-v1' });
  const text = 'Write a story about rabbits.';
  const index = rows.flatMap(row => row.turns).indexOf(text);
  if (index < 0 || !source.parses[index]?.sop) throw new Error('Missing controlled story producer');
  return { text, sop: source.parses[index].sop };
}

const documentProducer = {
  text: 'Draft a formal email to Mira to request the invoice.',
  heading: 'To: Mira\n\n',
  request: 'I am writing to request the invoice.',
  courtesy: 'Thank you for considering my request.',
  sop: [
    '@directive syntax.clause form=imperative verb="Draft" complement=$document',
    '@document syntax.nominal dependent="a" dependent="formal" head="email"',
    '@recipient syntax.nominal head="Mira"',
    '@address syntax.relation marker="to" from=$directive to=$recipient',
    '@purpose syntax.relation marker="to" from=$directive to=$act',
    '@act syntax.clause form=nonfinite verb="request" complement=$object',
    '@object syntax.nominal dependent="the" head="invoice"',
  ].join('\n'),
};

function sourceRange(wire, prior) {
  const start = Number(attrFirst(wire, 'start'));
  const end = Number(attrFirst(wire, 'end'));
  const text = attrFirst(wire, 'text');
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start &&
    end <= prior.length && text === prior.slice(start, end) ? { start, end, text } : null;
}

// Credit is based on actual delivered slices plus their declared assembly.
function shorterFromArtifact(turn, carriedIds, prior) {
  const { circuit } = turn;
  const reply = circuit.byType('chat.reply')[0];
  const result = circuit.get(attrFirst(reply, 'source'));
  if (result?.type !== 'tool.extract_result' || attrFirst(result, 'status') !== 'extract_found' ||
      attrFirst(result, 'value') !== turn.reply || attrFirst(reply, 'text') !== turn.reply ||
      turn.reply.length >= prior.length) return null;
  const selection = circuit.get(attrFirst(result, 'selection'));
  const source = attrFirst(selection, 'passage');
  if (selection?.type !== 'tool.extract_selection' || attrFirst(selection, 'status') !== 'extract_found' ||
      attrFirst(selection, 'strict_reduction') !== 'true' || !carriedIds.has(source)) return null;
  const references = circuit.byType('sem.artifact_reference').filter(wire => attrFirst(wire, 'artifact') === source);
  if (references.length !== 1) return null;
  const steps = circuit.byType('plan.extract_step').filter(step =>
    attrFirst(step, 'passage') === source && attrFirst(step, 'strict_reduction') === 'true' &&
    attrFirst(step, 'mode') === attrFirst(selection, 'mode') && attrFirst(step, 'limit') === attrFirst(selection, 'limit'));
  if (steps.length !== 1) return null;
  const methodId = attrFirst(steps[0], 'method');
  const stage = turn.stages.find(({ name }) => name === 'plan_refinement');
  const method = parseSop(stage.input).find(({ id, type }) => id === methodId && type === 'plan.extract_method');
  const separator = attrFirst(method, 'separator');
  if (!separator || separator.trim()) return null;
  const requirements = circuit.byType('session.required_unit').filter(unit => attrFirst(unit, 'artifact') === source)
    .map(unit => ({ id: unit.id, budget: attrFirst(unit, 'budget'), range: sourceRange(unit, prior) }));
  if (requirements.some(({ range }) => !range)) return null;
  let previous;
  let assembled = '';
  let count = 0;
  const selected = [];
  for (const id of attrValues(selection, 'span')) {
    const span = circuit.get(id);
    const range = sourceRange(span, prior);
    if (span?.type !== 'tool.source_sentence' || attrFirst(span, 'passage') !== source ||
        !range || (previous && range.start < previous.end)) return null;
    const structural = attrFirst(span, 'budget') === 'structural';
    const boundStructure = requirements.some(({ budget, range: unit }) =>
      budget === 'structural' && unit.start === range.start && unit.end === range.end);
    if (boundStructure !== structural) return null;
    if (previous) {
      const gap = prior.slice(previous.end, range.start);
      const retainedGap = requirements.some(({ range: unit }) => unit.start < previous.end && unit.end > range.start);
      const structuralJoin = structural || previous.structural;
      if (retainedGap || (structuralJoin && !gap.trim())) assembled += gap;
      else if (!structuralJoin || (!/\s$/u.test(assembled) && !/^\s/u.test(range.text))) assembled += separator;
    }
    selected.push({ ...range, outputStart: assembled.length });
    assembled += range.text;
    previous = { ...range, structural };
    count += Number(!structural);
  }
  const limit = Number(attrFirst(selection, 'limit'));
  const mode = attrFirst(selection, 'mode');
  return count >= 1 && Number.isSafeInteger(limit) && count <= limit &&
    (mode === 'max' || (mode === 'exact' && count === limit)) && assembled === turn.reply
    ? { result, reply, source, requirements, selected } : null;
}

function documentEvidence(turn, earlier, extraction) {
  const { heading, request, courtesy } = documentProducer;
  const expectedDraft = heading + request + ' ' + courtesy;
  if (earlier.reply !== expectedDraft || !extraction) return {};
  const { circuit } = turn;
  const { result, reply, source, requirements, selected } = extraction;
  const headingPreserved = selected.some(({ outputStart, text }) => outputStart === 0 && text.startsWith(heading)) &&
    turn.reply.startsWith(heading);
  const requestPreserved = selected.some(({ start, end, outputStart }) => {
    const sourceStart = heading.length;
    if (start > sourceStart || end < sourceStart + request.length) return false;
    const startInReply = outputStart + sourceStart - start;
    return turn.reply.slice(startInReply, startInReply + request.length) === request;
  });
  const number = attrFirst(circuit.byType('turn.context')[0], 'number');
  const artifact = circuit.byType('session.artifact').find(wire => attrFirst(wire, 'turn') === number &&
    attrFirst(wire, 'kind') === 'email' && attrFirst(wire, 'reply_id') === reply.id &&
    attrFirst(wire, 'evidence_id') === result.id && attrFirst(wire, 'text') === turn.reply);
  const previousReply = earlier.circuit.byType('chat.reply')[0];
  const previousArtifact = circuit.get(source);
  const previousTurn = attrFirst(previousArtifact, 'turn');
  const previousEvidence = attrFirst(previousReply, 'source');
  const receipt = Boolean(artifact) && requirements.length === 2 &&
    attrFirst(previousArtifact, 'required_count') === '2' && attrFirst(previousArtifact, 'evidence_id') === previousEvidence &&
    attrFirst(artifact, 'required_count') === '2' && attrFirst(result, 'required_count') === '2' &&
    ['structural', 'sentence'].every(budget => {
      const expected = budget === 'structural' ? heading : request;
      const unit = requirements.find(candidate => candidate.budget === budget && candidate.range.text === expected);
      const priorUnit = circuit.get(unit?.id);
      const originId = attrFirst(priorUnit, 'origin_id');
      const rendered = earlier.circuit.get(originId);
      if (!unit || rendered?.type !== 'tool.template_unit' ||
          attrFirst(rendered, 'budget') !== budget || attrFirst(rendered, 'result') !== previousEvidence ||
          attrFirst(priorUnit, 'origin_turn') !== previousTurn || sourceRange(rendered, earlier.reply)?.text !== expected ||
          Number(attrFirst(rendered, 'start')) !== unit.range.start) return false;
      const proof = circuit.byType('tool.extract_required_unit').find(wire =>
        attrFirst(wire, 'requirement') === unit.id && attrFirst(wire, 'result') === result.id);
      const range = sourceRange(proof, turn.reply);
      return range?.text === expected && circuit.byType('session.required_unit').some(wire =>
        attrFirst(wire, 'artifact') === artifact.id && attrFirst(wire, 'budget') === budget &&
        attrFirst(wire, 'origin_id') === originId && attrFirst(wire, 'origin_turn') === previousTurn &&
        sourceRange(wire, turn.reply)?.text === expected &&
        Number(attrFirst(wire, 'start')) === range.start && Number(attrFirst(wire, 'end')) === range.end);
    });
  return { headingPreserved, requestPreserved, receipt, exported: Boolean(artifact) };
}

if (values.select) {
  console.log(JSON.stringify(metadata, null, 2));
} else if (values.record) {
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selected);
  try {
    for (const row of selected) for (const text of row.turns) await reader.parse(text);
    reader.save(snapshot, binding);
    console.log(JSON.stringify(metadata));
  } finally { await reader.close(); }
} else {
  const runtime = resolve(values.runtime);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')));
  const reader = replaySyntaxReader(loadSyntaxSnapshot(snapshot), selected, binding);
  const sqlitePath = resolve(root, 'knowledge/data/browser.sqlite');
  if (!existsSync(sqlitePath)) throw new Error('Portable SQLite pack required');
  const app = await createSynthesizer({ sqlitePath, storage: 'sqlite', nluReader: reader });
  const directions = {};
  const producer = values['story-context'] ? controlledProducer() : values['document-context'] ? documentProducer : null;
  const captureStages = { captureStages: true };
  try {
    for (const row of selected) {
      const session = app.createSession();
      let earlier, current;
      if (producer) {
        for (const text of row.turns.slice(0, -1)) await reader.parse(text);
        earlier = await session.turn(producer.text, { syntaxSopOverride: producer.sop });
        current = await session.turn(row.turns.at(-1), captureStages);
      } else {
        for (const text of row.turns) {
          earlier = current;
          current = await session.turn(text, captureStages);
        }
      }
      const result = directions[row.direction] ??= { turns: 0, priorReplyStatus: {}, priorReaderStatus: {}, priorFirstStop: {}, exportedPriorReplies: 0,
        carriedMatchingArtifacts: 0, selectedCarriedArtifacts: 0, verifiedStrictlyShorterExtracts: 0, alignedDeicticOccurrences: 0, finalReplyStatus: {} };
      result.turns++;
      for (const [bucket, turn] of [[result.priorReplyStatus, earlier], [result.finalReplyStatus, current]]) {
        const status = turn.meta.status;
        bucket[status] = (bucket[status] ?? 0) + 1;
      }
      const readerStatus = earlier.meta.nluStatus;
      result.priorReaderStatus[readerStatus] = (result.priorReaderStatus[readerStatus] ?? 0) + 1;
      const progress = stageProgress([{ transcript: [{ stages: earlier.stages }] }], earlier.stages.map(stage => stage.name));
      const boundary = Object.keys(progress.all.firstStop)[0] ?? 'completed';
      result.priorFirstStop[boundary] = (result.priorFirstStop[boundary] ?? 0) + 1;
      const previousNumber = Number(attrFirst(earlier.circuit.byType('turn.context')[0], 'number'));
      const previousReply = earlier.circuit.byType('chat.reply')[0];
      const delivered = earlier.circuit.byType('session.artifact').filter(w => Number(attrFirst(w, 'turn')) === previousNumber
        && attrFirst(w, 'text') === earlier.reply && attrFirst(w, 'reply_id') === previousReply.id
        && attrFirst(w, 'evidence_id') === attrFirst(previousReply, 'source'));
      result.exportedPriorReplies += Number(delivered.length > 0);
      const carried = current.circuit.byType('session.artifact').filter(w => Number(attrFirst(w, 'turn')) === previousNumber
        && attrFirst(w, 'text') === earlier.reply && delivered.some(source => w.id === 'carry.' + previousNumber + '.' + source.id));
      result.carriedMatchingArtifacts += Number(carried.length > 0);
      const carriedIds = new Set(carried.map(wire => wire.id));
      result.selectedCarriedArtifacts += Number(current.circuit.byType('sem.artifact_reference')
        .some(ref => carriedIds.has(attrFirst(ref, 'artifact'))));
      const extraction = shorterFromArtifact(current, carriedIds, earlier.reply);
      result.verifiedStrictlyShorterExtracts += Number(Boolean(extraction));
      if (producer === documentProducer) {
        const checks = documentEvidence(current, earlier, extraction);
        const document = result.document ??= { expectedDrafts: 0, exportedVerifiedReductions: 0, preservesActAndObject: 0,
          preservesAddressee: 0, preservesBoth: 0, verifiedProtectedUnitReceipts: 0 };
        document.expectedDrafts += Number(earlier.reply === producer.heading + producer.request + ' ' + producer.courtesy);
        document.exportedVerifiedReductions += Number(Boolean(checks.exported));
        document.preservesActAndObject += Number(Boolean(checks.requestPreserved));
        document.preservesAddressee += Number(Boolean(checks.headingPreserved));
        document.preservesBoth += Number(Boolean(checks.requestPreserved && checks.headingPreserved));
        document.verifiedProtectedUnitReceipts += Number(Boolean(checks.receipt));
      }
      const input = row.turns.at(-1);
      result.alignedDeicticOccurrences += Number(current.circuit.byType('sem.mention').some(w => {
        const span = current.circuit.get(attrFirst(w, 'span'));
        if (span?.type !== 'turn.lexical_span') return false;
        const word = attrFirst(w, 'token');
        return ['this', 'it', 'that'].includes(word?.toLowerCase()) &&
          input.slice(Number(attrFirst(span, 'start')), Number(attrFirst(span, 'end'))) === word;
      }));
    }
    reader.finish();
    const context = !producer ? 'original_prefix' : producer === documentProducer ? 'substituted_document' : 'substituted_story';
    console.log(JSON.stringify({ ...metadata, context, directions }, null, 2));
  } finally { await app.close(); }
}
