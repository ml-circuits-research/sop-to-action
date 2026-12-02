import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst, attrValues } from '../../../src/core/sop.mjs';

const { values } = parseArgs({ options: { runtime: { type: 'string' }, live: { type: 'boolean' } } });
const root = fileURLToPath(new URL('../../../', import.meta.url));
const source = resolve(values.runtime ?? root, 'src/index.mjs');
const { createSynthesizer } = await import(pathToFileURL(source));
const { cases, eligible, seed } = JSON.parse(readFileSync(new URL('gold.json', import.meta.url)));
const app = await createSynthesizer({ sqlitePath: resolve(root, 'knowledge/data/browser.sqlite'),
  ...(!values.live && { nluReader: { name: 'declared lexical roles' } }) });

const link = (circuit, wire, key) => circuit.get(attrFirst(wire, key));

function inspect(circuit, reply, form, lemmas) {
  const [chat] = circuit.byType('chat.reply');
  const result = link(circuit, chat, 'source');
  const step = link(circuit, result, 'step');
  const record = link(circuit, result, 'evidence');
  const selection = circuit.byType('plan.label_choice').find(choice => attrFirst(choice, 'fallback') === step?.id);
  const alternative = link(circuit, selection, 'alternative');
  const fallback = alternative?.type === 'plan.lexical_alternative';
  const delivered = attrFirst(chat, 'result') === 'found' && result?.type === 'tool.result'
    && attrFirst(result, 'relation') === 'kind_definition' && record?.type === 'kb.record'
    && attrFirst(record, 'source') === 'wordnet31' && attrFirst(record, 'relation') === 'kind_definition'
    && attrValues(result, 'evidence').length === 1 && attrFirst(record, 'value') === reply
    && attrFirst(record, 'label') === attrFirst(step, 'label');
  if (!fallback) return { exact: delivered && attrFirst(step, 'label') === form, fallback: false };
  const path = link(circuit, alternative, 'path');
  const edge = link(circuit, alternative, 'edge');
  const phrase = link(circuit, alternative, 'phrase');
  const goal = link(circuit, alternative, 'goal');
  const exact = circuit.byType('tool.result').find(wire => attrFirst(wire, 'step') === attrFirst(selection, 'exact'));
  const lemma = attrFirst(step, 'label');
  const verified = delivered && lemmas.includes(lemma) && attrFirst(exact, 'status') === 'missing'
    && attrFirst(exact, 'label') === form && attrFirst(goal, 'label') === form
    && attrFirst(phrase, 'text') === form && attrFirst(phrase, 'governor') === attrFirst(goal, 'source')
    && attrFirst(path, 'status') === 'path_found' && attrFirst(path, 'evidence') === edge?.id
    && attrFirst(edge, 'subject') === 'https://api.conceptnet.io/c/en/' + form + '/n'
    && attrFirst(edge, 'object') === 'https://api.conceptnet.io/c/en/' + lemma
    && attrFirst(edge, 'predicate') === 'https://api.conceptnet.io/r/FormOf';
  return { exact: false, fallback: true, verified, lemma };
}

const rows = [];
try {
  for (const { form, lemmas } of cases) {
    const text = 'Could you define ' + form + '?';
    const syntax = '@verb syntax.clause form=interrogative subject=$listener auxiliary="Could" verb="define" complement=$term\n'
      + '@listener syntax.nominal head="you"\n@term syntax.nominal head="' + form + '"';
    const { circuit, meta, reply } = await app.createSession().turn(text, values.live ? {} : { syntaxSopOverride: syntax });
    rows.push({ form, lemmas, status: meta.status, ...inspect(circuit, reply, form, lemmas) });
  }
} finally { await app.close(); }
console.log(JSON.stringify({ seed, eligible, reader: values.live ? 'live BrainVSS' : 'controlled',
  turns: rows.length, exact: rows.filter(row => row.exact).length, mapped: rows.filter(row => row.fallback).length,
  verified: rows.filter(row => row.verified).length, outcomes: Object.fromEntries([...new Set(rows.map(row => row.status))]
    .map(status => [status, rows.filter(row => row.status === status).length])), rows }, null, 2));
