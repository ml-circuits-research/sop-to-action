// Aggregate replay on original English user turns. Assistant turns come from the runtime under test.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { stageProgress } from '../../external/stage-progress.mjs';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';
import { recordingSyntaxReader, replaySyntaxReader, loadSyntaxSnapshot } from '../../external/syntax-snapshot.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { attrFirst, attrValues } from '../../../src/core/sop.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const { values } = parseArgs({ options: {
  'story-context': { type: 'boolean' }, select: { type: 'boolean' }, record: { type: 'boolean' }, runtime: { type: 'string', default: root },
} });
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

// This checks the extraction evidence, without assigning relevance or style credit.
function shorterFromArtifact(turn, carriedIds, prior) {
  const { circuit } = turn;
  const reply = circuit.byType('chat.reply')[0];
  const result = circuit.get(attrFirst(reply, 'source'));
  if (result?.type !== 'tool.extract_result' || attrFirst(result, 'status') !== 'extract_found') return false;
  const selection = circuit.get(attrFirst(result, 'selection'));
  const source = selection && attrFirst(selection, 'passage');
  if (!carriedIds.has(source)) return false;
  let end = 0;
  const parts = [];
  for (const id of attrValues(selection, 'span')) {
    const span = circuit.get(id);
    if (span?.type !== 'tool.source_sentence' || attrFirst(span, 'passage') !== source) return false;
    const start = Number(attrFirst(span, 'start')), stop = Number(attrFirst(span, 'end'));
    const text = attrFirst(span, 'text');
    if (start < end || stop <= start || stop > prior.length || prior.slice(start, stop) !== text) return false;
    parts.push(text);
    end = stop;
  }
  return parts.length > 0 && parts.join(' ') === turn.reply && turn.reply.length < prior.length;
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
  const producer = values['story-context'] ? controlledProducer() : null;
  try {
    for (const row of selected) {
      const session = app.createSession();
      let earlier, current;
      if (producer) {
        for (const text of row.turns.slice(0, -1)) await reader.parse(text);
        earlier = await session.turn(producer.text, { syntaxSopOverride: producer.sop });
        current = await session.turn(row.turns.at(-1));
      } else {
        for (const text of row.turns) {
          earlier = current;
          current = await session.turn(text);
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
      const delivered = earlier.circuit.byType('session.artifact').filter(w => Number(attrFirst(w, 'turn')) === previousNumber
        && attrFirst(w, 'text') === earlier.reply);
      result.exportedPriorReplies += Number(delivered.length > 0);
      const carried = current.circuit.byType('session.artifact').filter(w => Number(attrFirst(w, 'turn')) === previousNumber
        && attrFirst(w, 'text') === earlier.reply && delivered.some(source => w.id === 'carry.' + previousNumber + '.' + source.id));
      result.carriedMatchingArtifacts += Number(carried.length > 0);
      const carriedIds = new Set(carried.map(wire => wire.id));
      result.selectedCarriedArtifacts += Number(current.circuit.byType('sem.artifact_reference')
        .some(ref => carriedIds.has(attrFirst(ref, 'artifact'))));
      result.verifiedStrictlyShorterExtracts += Number(shorterFromArtifact(current, carriedIds, earlier.reply));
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
    console.log(JSON.stringify({ ...metadata, context: producer ? 'substituted_story' : 'original_prefix', directions }, null, 2));
  } finally { await app.close(); }
}
