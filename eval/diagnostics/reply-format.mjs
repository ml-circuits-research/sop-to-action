#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const wordRequest = /(?:^|[.!?]\s+)answer (?:with|in) (?:one|a single) word(?=\s*(?:[.!?]?$|:))/iu;
const numberRequest = /(?:^|[.!?]\s+)(?:answer with (?:only|just) the number|just the number)(?:, please)?[.!]?\s*$/iu;
const oneWord = /^[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*[.!?]?$/u;
const oneNumber = /^[+−-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?[.]?$/u;

/** Check only a concrete format explicitly requested in the user's current turn. */
export function checkReplyFormat(user, reply) {
  const format = wordRequest.test(user) ? 'oneWord' : numberRequest.test(user) ? 'oneNumber' : null;
  if (!format) return null;
  const text = typeof reply === 'string' ? reply.trim() : '';
  return { format, ok: (format === 'oneWord' ? oneWord : oneNumber).test(text) };
}

export function auditReplyFormats(run) {
  const rows = [];
  for (const nlu of run.nlu) {
    for (const strategy of run.strategies) {
      const row = { nlu, strategy, oneWord: { pass: 0, total: 0 }, oneNumber: { pass: 0, total: 0 }, missingTranscripts: [], failures: [] };
      for (const id of run.cases) {
        const transcript = run.results[nlu]?.[id]?.[strategy]?.transcript;
        if (!Array.isArray(transcript)) {
          row.missingTranscripts.push(id);
          continue;
        }
        for (const turn of transcript) {
          const check = checkReplyFormat(turn.user, turn.assistant);
          if (!check) continue;
          row[check.format].total++;
          if (check.ok) row[check.format].pass++;
          else row.failures.push({ case: id, turn: turn.n, format: check.format, reply: turn.assistant });
        }
      }
      rows.push(row);
    }
  }
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--json')) throw new Error('Usage: node eval/diagnostics/reply-format.mjs [--json]');
  const run = JSON.parse(readFileSync(new URL('../last-run.json', import.meta.url), 'utf8'));
  const rows = auditReplyFormats(run);
  if (args.includes('--json')) console.log(JSON.stringify({ runAt: run.runAt, rows }, null, 2));
  else {
    console.log('NLU / strategy | one word | number only | missing transcripts');
    for (const row of rows) {
      console.log(`${row.nlu} / ${row.strategy} | ${row.oneWord.pass}/${row.oneWord.total} | ${row.oneNumber.pass}/${row.oneNumber.total} | ${row.missingTranscripts.length}`);
    }
  }
}
