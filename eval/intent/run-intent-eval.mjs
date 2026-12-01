#!/usr/bin/env node
/**
 * run-intent-eval.mjs — structural golden evaluation of the generic intent layer.
 *
 * Every utterance is replayed through the REAL pipeline (createSynthesizer + one turn, strategy
 * `decision-table`) and scored on the wires the pipeline emitted — never on the reply text and
 * never with an LLM. After a turn the circuit's `turn.intent` wires are read back and compared
 * against the golden expectation:
 *
 *   - kind is required: every expected kind must be present;
 *   - arg.<key>=<value> pairs are a SUBSET check on that intent's own args;
 *   - `none` passes when no `turn.intent` wire was emitted or when the only intents are
 *     `smalltalk` (the fallback kind). See eval/intent/README.md for the negative convention.
 *   - unexpected non-smalltalk kinds FAIL the turn (a spurious intent is a real defect), and so
 *     does a missing expected one.
 *
 * Case files live in eval/intent/cases/*.md, one file per group:
 *
 *   # <group name>
 *   Case: <group-id>
 *   ## Utterances
 *   1: <NL utterance>
 *   ## Expected
 *   - 1: state_pref arg.pref=max_sentences arg.val=2
 *   - 2: ask_question arg.q_kind=why, instruct arg.style=word_only
 *   - 3: none
 *
 * Outputs: eval/intent/last-run.md and eval/intent/last-run.json (one per group score + checks).
 *
 * Usage: node eval/intent/run-intent-eval.mjs [--group all|csv] [--strategy decision-table]
 *        [--nlu spacy|hmm-rules|rvss] [--seed N]
 *
 * Zero npm dependencies (node stdlib only). No LLM anywhere.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSynthesizer } from '../../src/index.mjs';
import { attrFirst, attrValues } from '../../src/core/sop.mjs';

export const EVAL_DIR = fileURLToPath(new URL('.', import.meta.url));
export const CASES_DIR = join(EVAL_DIR, 'cases');

const USAGE = `Usage: node eval/intent/run-intent-eval.mjs [--group all|csv] [--strategy decision-table] [--nlu spacy|hmm-rules|rvss] [--seed N]

  --group     all or a comma-separated list of group ids (default: all, discovered under eval/intent/cases/)
  --strategy  strategy used to replay the turns (default: decision-table; the intent layer runs in
              every strategy's shared pipeline, the assertion target is structural)
  --nlu       NLU strategy for replay (default: spacy)
  --seed      synthesizer seed (default: 101)

Replays every utterance through the real pipeline and scores the emitted turn.intent wires
structurally (no reply text, no LLM). Writes eval/intent/last-run.md and last-run.json.`;

// =============================================================================
// Golden-format parsers (the file format is the contract; also used by the unit tests)
// =============================================================================

export function trimBlankEdges(lines) {
  let start = 0;
  let end = lines.length;
  while (start < end && !lines[start].trim()) start += 1;
  while (end > start && !lines[end - 1].trim()) end -= 1;
  return lines.slice(start, end);
}

/**
 * Parse one expectation block such as `state_pref arg.pref=max_sentences` or
 * `ask_question arg.q_kind=why, instruct arg.style=word_only` into
 * `[{ kind, args: { 'arg.pref': 'max_sentences' } }, ...]`. `none` is its own expectation.
 */
export function parseIntentExpectation(spec) {
  const out = [];
  for (const chunk of String(spec ?? '').split(',')) {
    const tokens = chunk.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const kind = tokens[0].toLowerCase();
    const args = {};
    for (const token of tokens.slice(1)) {
      const eq = token.indexOf('=');
      if (eq <= 0) continue;
      args[token.slice(0, eq)] = token.slice(eq + 1);
    }
    out.push({ kind, args });
  }
  return out;
}

/**
 * Parse one golden case file: `# title`, `Case: <id>`, `## Utterances` (`N: text` lines) and
 * `## Expected` (`- N: <kind> [arg.k=v ...][, <kind> ...]` lines).
 */
export function parseIntentCase(text, { file = '' } = {}) {
  const out = { title: '', caseId: '', file, utterances: [], expected: new Map() };
  let section = '';
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('## ')) {
      section = line.slice(3).trim().toLowerCase();
      continue;
    }
    if (line.startsWith('# ')) {
      if (!out.title) out.title = line.slice(2).trim();
      continue;
    }
    if (line.startsWith('Case:')) {
      out.caseId = line.slice(5).trim();
      continue;
    }
    if (section === 'utterances') {
      const idx = line.indexOf(':');
      if (idx <= 0) continue;
      const n = Number(line.slice(0, idx).trim());
      if (!Number.isInteger(n)) continue;
      out.utterances.push({ n, text: line.slice(idx + 1).trim() });
      continue;
    }
    if (section === 'expected') {
      if (!line.startsWith('- ')) continue;
      const body = line.slice(2).trim();
      const idx = body.indexOf(':');
      if (idx <= 0) continue;
      const n = Number(body.slice(0, idx).trim());
      if (!Number.isInteger(n)) continue;
      out.expected.set(n, parseIntentExpectation(body.slice(idx + 1)));
    }
  }
  if (!out.caseId) out.caseId = out.title.toLowerCase().replaceAll(' ', '-');
  return out;
}

/** Read every `eval/intent/cases/*.md` group, sorted by file name. */
export function loadIntentCases({ dir = CASES_DIR, groups = null } = {}) {
  if (!existsSync(dir)) return [];
  const wanted = groups ? new Set(groups) : null;
  const cases = [];
  for (const fname of readdirSync(dir).sort()) {
    if (!fname.endsWith('.md')) continue;
    const parsed = parseIntentCase(readFileSync(join(dir, fname), 'utf8'), { file: fname });
    if (wanted && !wanted.has(parsed.caseId)) continue;
    cases.push(parsed);
  }
  return cases;
}

// =============================================================================
// Structural matching
// =============================================================================

/** Read the intent wires of a finished turn into plain descriptors. */
export function readIntents(circuit) {
  if (!circuit || typeof circuit.byType !== 'function') return [];
  return circuit.byType('turn.intent').map((w) => ({
    kind: attrFirst(w, 'kind', ''),
    args: Object.fromEntries(
      Object.keys(w.attrs || {})
        .filter((k) => k.startsWith('arg.'))
        .map((k) => [k, attrValues(w, k)[0]]),
    ),
    target: attrFirst(w, 'target', null),
    source: attrFirst(w, 'source', null),
  }));
}

const NON_INTENT_KINDS = new Set(['smalltalk']);

function argsSubset(expectedArgs, actualArgs) {
  for (const [k, v] of Object.entries(expectedArgs)) {
    if (String(actualArgs?.[k] ?? '') !== String(v)) return false;
  }
  return true;
}

/**
 * Score one turn: `expected` is the parsed expectation list (`[]` for `none`).
 * Returns `{ ok, note }` — see the header for the exact semantics.
 */
export function checkIntentExpectation(expected, actualIntents) {
  const isNone = expected.length === 0 || expected.every((e) => e.kind === 'none');
  const real = actualIntents.filter((x) => !NON_INTENT_KINDS.has(x.kind));
  if (isNone) {
    return real.length
      ? { ok: false, note: `expected none, got ${real.map((x) => x.kind).join(',')}` }
      : { ok: true, note: actualIntents.length ? 'smalltalk only' : 'no intents' };
  }
  const notes = [];
  let ok = true;
  for (const want of expected) {
    if (want.kind === 'none') continue;
    const hits = actualIntents.filter((x) => x.kind === want.kind);
    if (!hits.length) {
      ok = false;
      notes.push(`missing ${want.kind}`);
      continue;
    }
    if (!hits.some((x) => argsSubset(want.args, x.args))) {
      ok = false;
      notes.push(`${want.kind} args mismatch (want ${JSON.stringify(want.args)}, got ${JSON.stringify(hits.map((x) => x.args))})`);
    }
  }
  const wantedKinds = new Set(expected.map((e) => e.kind));
  const extra = real.filter((x) => !wantedKinds.has(x.kind)).map((x) => x.kind);
  if (extra.length) {
    ok = false;
    notes.push(`unexpected ${[...new Set(extra)].join(',')}`);
  }
  return { ok, note: notes.length ? notes.join('; ') : 'ok' };
}

// =============================================================================
// Runner
// =============================================================================

function parseArgs(argv) {
  const out = { group: 'all', strategy: 'decision-table', nlu: 'spacy', seed: 101 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return { help: true };
    if (arg === '--group') out.group = argv[++i] ?? 'all';
    else if (arg === '--strategy') out.strategy = argv[++i] ?? 'decision-table';
    else if (arg === '--nlu') out.nlu = argv[++i] ?? 'spacy';
    else if (arg === '--seed') out.seed = Number(argv[++i] ?? 101);
  }
  return out;
}

function writeReports({ runAt, opts, groups, totals }) {
  const lines = [];
  lines.push('# Intent eval last run');
  lines.push('');
  lines.push(`Run: ${runAt} | seed ${opts.seed} | nlu: ${opts.nlu} | strategy: ${opts.strategy} | structural checks, no LLM`);
  lines.push('');
  lines.push('## Scores per group');
  lines.push('');
  lines.push('| Group | Pass | Total | Rate |');
  lines.push('| --- | --- | --- | --- |');
  for (const g of groups) {
    lines.push(`| ${g.id} | ${g.passed} | ${g.total} | ${g.total ? Math.round((100 * g.passed) / g.total) : 0}% |`);
  }
  lines.push(`| **total** | ${totals.passed} | ${totals.total} | ${totals.total ? Math.round((100 * totals.passed) / totals.total) : 0}% |`);
  lines.push('');
  lines.push('## Failures');
  lines.push('');
  const failures = groups.flatMap((g) => g.checks.filter((c) => !c.ok).map((c) => ({ group: g.id, ...c })));
  if (!failures.length) {
    lines.push('None — every golden expectation matched the emitted turn.intent wires.');
  } else {
    lines.push('| Group | Turn | Utterance | Expected | Emitted | Note |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const f of failures) {
      lines.push(`| ${f.group} | ${f.turn} | ${f.text.replaceAll('|', '/')} | ${f.expected} | ${f.actual || '—'} | ${f.note.replaceAll('|', '/')} |`);
    }
  }
  lines.push('');
  lines.push('## Legend');
  lines.push('');
  lines.push('- `kind` must be emitted; `arg.key=value` pairs are a subset check on that intent\'s args.');
  lines.push('- `none` passes with no `turn.intent` wire or with `smalltalk` only; any other kind fails.');
  lines.push('- An unexpected non-smalltalk kind fails the turn (a spurious intent is a defect too).');
  lines.push('');
  writeFileSync(join(EVAL_DIR, 'last-run.md'), `${lines.join('\n')}\n`);

  writeFileSync(join(EVAL_DIR, 'last-run.json'), `${JSON.stringify({
    runAt,
    seed: opts.seed,
    nlu: opts.nlu,
    strategy: opts.strategy,
    groups: Object.fromEntries(groups.map((g) => [g.id, {
      passed: g.passed,
      total: g.total,
      checks: g.checks,
    }])),
    totals,
  }, null, 2)}\n`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE);
    return;
  }
  const selections = opts.group === 'all' ? null : opts.group.split(',').map((s) => s.trim()).filter(Boolean);
  const cases = loadIntentCases({ groups: selections });
  if (!cases.length) {
    console.error(`No intent cases found under ${CASES_DIR}${selections ? ` for groups: ${selections.join(',')}` : ''}`);
    process.exitCode = 1;
    return;
  }

  const synth = await createSynthesizer({ strategy: opts.strategy, storage: 'memory', nluStrategy: opts.nlu, seed: opts.seed });
  const groups = [];
  const totals = { passed: 0, total: 0 };
  try {
    for (const c of cases) {
      const checks = [];
      let passed = 0;
      for (const u of c.utterances) {
        // One fresh session per utterance: the assertion target is a single turn's intents, so
        // state from earlier turns (e.g. a stated preference) must not leak in.
        const session = synth.createSession();
        const res = await session.turn(u.text);
        const intents = readIntents(res.circuit);
        const expectedList = c.expected.get(u.n) ?? [];
        const { ok, note } = checkIntentExpectation(expectedList, intents);
        if (ok) passed += 1;
        checks.push({
          turn: u.n,
          text: u.text,
          expected: expectedList.length ? expectedList.map((e) => (Object.keys(e.args).length ? `${e.kind} ${Object.entries(e.args).map(([k, v]) => `${k}=${v}`).join(' ')}` : e.kind)).join(', ') : 'none',
          actual: intents.map((x) => x.kind).join(', '),
          intents,
          ok,
          note,
        });
      }
      groups.push({ id: c.caseId, title: c.title, passed, total: checks.length, checks });
      totals.passed += passed;
      totals.total += checks.length;
    }
  } finally {
    if (typeof synth.close === 'function') await synth.close();
  }

  const runAt = new Date().toISOString();
  writeReports({ runAt, opts: { ...opts }, groups, totals });

  const rows = [['intent eval', 'pass', 'total', 'rate']];
  for (const g of groups) rows.push([g.id, `${g.passed}`, `${g.total}`, `${g.total ? Math.round((100 * g.passed) / g.total) : 0}%`]);
  rows.push(['TOTAL', `${totals.passed}`, `${totals.total}`, `${totals.total ? Math.round((100 * totals.passed) / totals.total) : 0}%`]);
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  for (const r of rows) console.log(r.map((cell, i) => cell.padEnd(widths[i])).join('  '));

  const failures = groups.flatMap((g) => g.checks.filter((x) => !x.ok).map((x) => ({ g: g.id, ...x })));
  if (failures.length) {
    console.log('\nfailures:');
    for (const f of failures) {
      console.log(`  ${f.g} #${f.turn} "${f.text}" expected [${f.expected}] emitted [${f.actual || '—'}] — ${f.note}`);
    }
  }
  console.log(`\nwrote eval/intent/last-run.md and eval/intent/last-run.json`);
  if (failures.length) process.exitCode = 1;
}

const invokedDirectly = process.argv[1] && fileURLToPath(new URL(`file://${process.argv[1]}`)) === fileURLToPath(new URL(import.meta.url));
if (invokedDirectly) {
  main().catch((err) => {
    console.error(err?.stack || String(err));
    process.exitCode = 1;
  });
}
