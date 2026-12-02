import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { inspectLexicalDelivery } from './evidence.mjs';

const { values } = parseArgs({ options: { runtime: { type: 'string' }, live: { type: 'boolean' } } });
const root = fileURLToPath(new URL('../../../', import.meta.url));
const source = resolve(values.runtime ?? root, 'src/index.mjs');
const { createSynthesizer } = await import(pathToFileURL(source));
const { cases, eligible, seed } = JSON.parse(readFileSync(new URL('gold.json', import.meta.url)));
const app = await createSynthesizer({ sqlitePath: resolve(root, 'knowledge/data/browser.sqlite'),
  ...(!values.live && { nluReader: { name: 'declared lexical roles' } }) });

const rows = [];
try {
  for (const { form, lemmas } of cases) {
    const text = 'Could you define ' + form + '?';
    const syntax = '@verb syntax.clause form=interrogative subject=$listener auxiliary="Could" verb="define" complement=$term\n'
      + '@listener syntax.nominal head="you"\n@term syntax.nominal head="' + form + '"';
    const { circuit, meta, reply } = await app.createSession().turn(text, values.live ? {} : { syntaxSopOverride: syntax });
    rows.push({ form, lemmas, status: meta.status, ...inspectLexicalDelivery(circuit, reply, form, lemmas, text) });
  }
} finally { await app.close(); }
console.log(JSON.stringify({ seed, eligible, reader: values.live ? 'live BrainVSS' : 'controlled',
  turns: rows.length, exact: rows.filter(row => row.exact).length, mapped: rows.filter(row => row.fallback).length,
  verified: rows.filter(row => row.verified).length, outcomes: Object.fromEntries([...new Set(rows.map(row => row.status))]
    .map(status => [status, rows.filter(row => row.status === status).length])), rows }, null, 2));
