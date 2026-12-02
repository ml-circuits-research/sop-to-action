import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { attrFirst, parseSop } from '../../src/core/sop.mjs';
import { digest } from '../external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../external/syntax-snapshot.mjs';

const clauseForms = ['imperative', 'declarative', 'interrogative', 'fragment', 'nonfinite'];
const syntaxTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const readerStatuses = new Set(['ok', 'no-match', 'error', 'unavailable']);

function grammar(sop, position) {
  let wires;
  try {
    wires = parseSop(sop ?? '');
  } catch {
    throw new Error(`Malformed snapshot SOP at turn ${position}`);
  }
  if (wires.some(({ type }) => !syntaxTypes.has(type))) {
    throw new Error(`Unexpected snapshot wire type at turn ${position}`);
  }
  const clauses = wires.filter(({ type }) => type === 'syntax.clause');
  const forms = new Set(clauses.map((clause) => attrFirst(clause, 'form')));
  if ([...forms].some((form) => !clauseForms.includes(form))) {
    throw new Error(`Unexpected snapshot clause form at turn ${position}`);
  }
  return {
    clauseCount: clauses.length >= 3 ? '3+' : String(clauses.length),
    clauseForms: clauseForms.filter((form) => forms.has(form)),
    relation: wires.some(({ type }) => type === 'syntax.relation'),
    coordination: wires.some(({ type }) => type === 'syntax.coordination'),
  };
}

function classification(turn, parse, position) {
  if (!readerStatuses.has(parse.status) || !Number.isSafeInteger(parse.candidateCount)
      || parse.candidateCount < 0 || (parse.status === 'ok') !== Boolean(parse.sop?.trim())
      || (parse.status === 'ok' && parse.candidateCount === 0)) {
    throw new Error(`Invalid snapshot parse metadata at turn ${position}`);
  }
  const stage = turn.stages.filter(({ name }) => name === 'syntax_to_plan');
  if (stage.length > 1) throw new Error(`Duplicate syntax-to-plan evidence at turn ${position}`);
  const [grounding] = stage;
  // A caught turn exception can leave both stage and reader evidence unreported.
  const interrupted = !grounding && turn.outcome === 'error' &&
    turn.nlu?.status === 'unreported' && turn.nlu?.candidates === null;
  if (!interrupted && (turn.nlu?.status !== parse.status || turn.nlu?.candidates !== parse.candidateCount)) {
    throw new Error(`Run and snapshot reader metadata differ at turn ${position}`);
  }
  if (parse.status === 'error' || parse.status === 'unavailable') return 'nluError';
  if (parse.status === 'no-match') return 'nluNoMatch';
  if (grounding?.status !== 'quiescent' || grounding.outputCount === null) return 'unresolved';
  if (!Number.isSafeInteger(grounding.outputCount) || grounding.outputCount < 0) {
    throw new Error(`Invalid syntax-to-plan output count at turn ${position}`);
  }
  return grounding.outputCount ? 'produced' : 'unsupported';
}

function emptyCounts() {
  return { turns: 0, produced: 0, unsupported: 0, unresolved: 0, nluError: 0, nluNoMatch: 0 };
}

function increment(counts, status) {
  counts.turns++;
  counts[status]++;
}

function sampleFromRun(run) {
  if (!Array.isArray(run.results) || !run.results.length) throw new Error('Invalid run results');
  const ids = new Set();
  return run.results.map(({ id, transcript }, row) => {
    if (typeof id !== 'string' || !id || ids.has(id) || !Array.isArray(transcript) || !transcript.length) {
      throw new Error(`Invalid run conversation at position ${row + 1}`);
    }
    ids.add(id);
    const turns = transcript.map((turn, index) => {
      if (turn?.n !== index + 1 || typeof turn.user !== 'string' || !turn.user.trim()
          || !Array.isArray(turn.stages) || turn.stages.some((stage) => !stage || typeof stage.name !== 'string')) {
        throw new Error(`Invalid run turn ${index + 1} in conversation ${row + 1}`);
      }
      return turn.user;
    });
    return { id, turns };
  });
}

/** Descriptive coverage of parser structure and stage evidence, independent of reply correctness. */
export async function profileSyntaxCoverage(run, snapshot) {
  if (run.nlu !== snapshot.reader) throw new Error('Run and snapshot reader mismatch');
  if (snapshot.parseDigest !== digest(JSON.stringify(snapshot.parses))) throw new Error('Snapshot parse checksum mismatch');
  const { pool, manifestDigest, percent, sampleSeed } = run;
  const selected = sampleFromRun(run);
  const reader = replaySyntaxReader(snapshot, selected, { pool, manifestDigest, percent, sampleSeed });
  const all = emptyCounts();
  const rows = new Map();
  let position = 0;
  for (const { transcript } of run.results) {
    for (const turn of transcript) {
      position++;
      const parse = await reader.parse(turn.user);
      const status = classification(turn, parse, position);
      const profile = grammar(parse.sop, position);
      const key = JSON.stringify(profile);
      if (!rows.has(key)) rows.set(key, { key, profile, ...emptyCounts() });
      increment(rows.get(key), status);
      increment(all, status);
    }
  }
  reader.finish();
  const compareKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  const withoutKey = ({ key: _key, ...row }) => row;
  const profiles = [...rows.values()].sort((a, b) => b.turns - a.turns || compareKey(a, b)).map(withoutKey);
  const unsupportedProfiles = [...rows.values()].filter(({ unsupported }) => unsupported > 0)
    .sort((a, b) => b.unsupported - a.unsupported || compareKey(a, b)).map(withoutKey);
  return { pool, reader: snapshot.reader, conversations: selected.length, all, profiles, unsupportedProfiles };
}

const USAGE = 'Usage: node eval/diagnostics/syntax-coverage.mjs RUN_JSON SYNTAX_SNAPSHOT_JSON';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log(USAGE);
  } else if (args.length !== 2) {
    console.error(USAGE);
    process.exitCode = 1;
  } else {
    try {
      const [runPath, snapshotPath] = args;
      const run = JSON.parse(readFileSync(runPath, 'utf8'));
      const snapshot = loadSyntaxSnapshot(snapshotPath);
      console.log(JSON.stringify(await profileSyntaxCoverage(run, snapshot), null, 2));
    } catch (error) {
      console.error(error instanceof SyntaxError ? 'Invalid JSON in coverage inputs' : error.message);
      process.exitCode = 1;
    }
  }
}
