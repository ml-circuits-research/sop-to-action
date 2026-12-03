import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { readFixedPool } from '../../../../eval/fixed.mjs';
import { digest, readPool, sampleCases } from '../../../../eval/external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../../../eval/external/syntax-snapshot.mjs';

const root = new URL('../../../../', import.meta.url);
const cohorts = ['fixed', 'wb', 'wildchat1', 'wildchat2', 'fresh'];
const stageNames = ['source_analysis', 'syntax_to_semantics'];
const packPath = new URL('./inputs.json.gz', import.meta.url);
const checksumPath = new URL('./inputs.sha256', import.meta.url);
const getPath = path => fileURLToPath(new URL(path, root));
const hash = value => digest(JSON.stringify(value));

function paths(cohort) {
  return {
    syntaxPath: '.cache/supplied-round/' + cohort + '.after.syntax.json',
    reportPath: '.cache/fluency-broad-eval/broad-' + cohort + '.json',
  };
}

function cachedCapture(cohort) {
  const { syntaxPath, reportPath } = paths(cohort);
  const snap = loadSyntaxSnapshot(getPath(syntaxPath));
  const bytes = readFileSync(new URL(reportPath, root));
  const report = JSON.parse(bytes);
  assert.equal(report.syntaxMode, 'replay');
  for (const field of ['pool', 'manifestDigest', 'percent', 'sampleSeed', 'nlu']) assert.equal(report[field], snap[field]);
  const { version, pool, manifestDigest, percent, sampleSeed, nlu, reader, sample, parses, parseDigest } = snap;
  const snapshot = { version, pool, manifestDigest, percent, sampleSeed, nlu, reader, sample, parses, parseDigest };
  const results = report.results.map(({ id, transcript }) => [id, transcript.map(({ assistant, stages }) => [
    assistant, stages.filter(stage => stageNames.includes(stage.name)),
  ])]);
  return { snapshot, reportDigest: digest(bytes), results, rawReport: report };
}

function readPack() {
  const packed = readFileSync(packPath);
  const contents = gunzipSync(packed);
  const [compressedDigest, contentDigest] = readFileSync(checksumPath, 'utf8').trim().split('\n');
  assert.equal(digest(packed), compressedDigest, 'Compressed natural dialogue pack checksum');
  assert.equal(digest(contents), contentDigest, 'Uncompressed natural dialogue pack checksum');
  const { version, captures } = JSON.parse(contents);
  assert.equal(version, 1, 'Natural dialogue pack version');
  assert.deepEqual(Object.keys(captures), cohorts, 'Packed cohort identities and precedence');
  return captures;
}

async function validateCaptures(captures) {
  const pools = new Map();
  const conversations = new Map();
  const bindings = {};
  const occurrences = [];
  const duplicateDifferences = [];
  for (const cohort of cohorts) {
    const { syntaxPath, reportPath } = paths(cohort);
    const { snapshot: snap, reportDigest, results, rawReport } = captures[cohort];
    assert.match(reportDigest, /^[a-f0-9]{64}$/u);
    assert.equal(digest(JSON.stringify(snap.parses)), snap.parseDigest, 'Frozen BrainVSS payload checksum');
    assert.equal(snap.reader, 'brainvss');
    assert.equal(snap.nlu, 'brainvss');
    const { pool, percent, sampleSeed, nlu } = snap;
    if (!pools.has(pool)) pools.set(pool, pool === 'fixed' ? readFixedPool() : readPool(pool));
    const { cases, manifestDigest } = pools.get(pool);
    const selected = sampleCases(cases, percent, sampleSeed);
    const binding = { pool, manifestDigest, percent, sampleSeed, nlu };
    const reader = replaySyntaxReader(snap, selected, binding);
    assert.equal(results.length, selected.length);
    if (rawReport) assert.equal(rawReport.poolSize, cases.length);
    let turns = 0;
    for (const [index, item] of selected.entries()) {
      const [savedId, savedTurns] = results[index];
      assert.equal(savedId, item.id, cohort + ' case alignment');
      assert.equal(savedTurns.length, item.turns.length);
      const recorded = rawReport?.results[index];
      if (recorded) assert.equal(recorded.category, item.category, cohort + ' category alignment');
      const rows = [];
      for (const [offset, text] of item.turns.entries()) {
        const [assistant, historical] = savedTurns[offset];
        assert.ok(assistant === null || typeof assistant === 'string');
        assert.ok(Array.isArray(historical) && historical.every(stage => stageNames.includes(stage.name)));
        const parse = await reader.parse(text);
        if (recorded) {
          const saved = recorded.transcript[offset];
          assert.equal(saved.n, offset + 1);
          assert.equal(saved.user === text, true, cohort + ' turn alignment');
          assert.deepEqual(saved.nlu, { status: parse.status, candidates: parse.candidateCount }, cohort + ' historical NLU alignment');
        }
        rows.push({ text, parse, assistant, historical });
        turns++;
      }
      const key = pool + '/' + item.id;
      const entry = { key, pool, id: item.id, category: item.category, cohorts: [cohort], rows };
      occurrences.push(entry);
      const existing = conversations.get(key);
      if (existing) {
        assert.equal(hash(existing.rows.map(row => row.text)), hash(rows.map(row => row.text)), 'Overlapping case input differs: ' + key);
        for (const [offset, row] of rows.entries()) {
          const chosen = existing.rows[offset];
          const parseDiffers = hash(row.parse) !== hash(chosen.parse);
          const historyDiffers = hash(row.historical) !== hash(chosen.historical);
          const assistantDiffers = row.assistant !== chosen.assistant;
          if (parseDiffers || historyDiffers || assistantDiffers) duplicateDifferences.push({
            key, turn: offset + 1, selectedCohort: existing.cohorts[0], otherCohort: cohort,
            parseDiffers, historyDiffers, assistantDiffers,
          });
        }
        existing.cohorts.push(cohort);
      } else {
        conversations.set(key, { ...entry, cohorts: [cohort] });
      }
    }
    reader.finish();
    bindings[cohort] = { ...binding, reader: snap.reader, cases: selected.length, turns,
      sampleDigest: snap.sample, parseDigest: snap.parseDigest, reportDigest,
      syntaxPath, reportPath };
  }
  return { conversations: [...conversations.values()], occurrences, bindings, duplicateDifferences };
}


export async function loadNaturalDialogues() {
  return validateCaptures(readPack());
}

async function verifyOrRebuild(rebuild) {
  const cache = Object.fromEntries(cohorts.map(cohort => [cohort, cachedCapture(cohort)]));
  const expected = await validateCaptures(cache);
  const captures = Object.fromEntries(Object.entries(cache).map(([cohort, { rawReport, ...capture }]) => [cohort, capture]));
  const contents = Buffer.from(JSON.stringify({ version: 1, captures }) + '\n');
  const packed = gzipSync(contents, { level: 9 });
  if (rebuild) {
    writeFileSync(packPath, packed);
    writeFileSync(checksumPath, digest(packed) + '\n' + digest(contents) + '\n');
  }
  assert.equal(digest(gunzipSync(readFileSync(packPath))), digest(contents), 'Pack derivation differs from original captures');
  assert.deepEqual(await loadNaturalDialogues(), expected);
  console.log('Verified ' + expected.conversations.length + ' conversations and '
    + expected.occurrences.reduce((count, occurrence) => count + occurrence.rows.length, 0)
    + ' recorded turns against the original local captures.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, ...extra] = process.argv.slice(2);
  if (extra.length || !['--verify', '--rebuild', '--portable'].includes(mode)) {
    throw new Error('Usage: node inputs.mjs --portable | --verify | --rebuild');
  }
  if (mode === '--portable') {
    const result = await loadNaturalDialogues();
    console.log(JSON.stringify({ conversations: result.conversations.length,
      turns: result.conversations.reduce((count, conversation) => count + conversation.rows.length, 0),
      recordedConversations: result.occurrences.length,
      recordedTurns: result.occurrences.reduce((count, occurrence) => count + occurrence.rows.length, 0),
      dataDigest: hash(result) }, null, 2));
  } else {
    await verifyOrRebuild(mode === '--rebuild');
  }
}
