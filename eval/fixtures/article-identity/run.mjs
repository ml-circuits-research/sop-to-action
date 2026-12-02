import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst, attrValues } from '../../../src/core/sop.mjs';
import { normalizeLabel } from '../../../src/knowledge-pack/label.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { witnessedLookupResult, witnessedRealization } from '../lexical-forms/evidence.mjs';

const { values } = parseArgs({ options: { runtime: { type: 'string' }, capture: { type: 'boolean' },
  controlled: { type: 'boolean' } } });
const root = fileURLToPath(new URL('../../../', import.meta.url));
const raw = readFileSync(new URL('gold.json', import.meta.url), 'utf8');
const { seed, cases } = JSON.parse(raw);
const rows = cases.flatMap((source, i) => ['lower', 'title'].map(style => {
  const words = source.label.split(' ').map((word, index) =>
    style === 'title' && index ? word[0].toUpperCase() + word.slice(1) : word);
  return { ...source, style, words, id: i + '-' + style, turns: ['Could you describe ' + words.join(' ') + '?'] };
}));
const snapshot = fileURLToPath(new URL('brainvss.json', import.meta.url));
const binding = { pool: 'article-identity', manifestDigest: digest(raw), percent: 100, sampleSeed: seed, nlu: 'brainvss' };

function observedPair(circuit, label, group, fullTerms, bareTerms) {
  const namespace = 'http://www.wikidata.org/entity/';
  const queries = circuit.byType('graph.label_identity_query').filter(query =>
    normalizeLabel(attrFirst(query, 'literal')) === label
    && normalizeLabel(attrFirst(query, 'alternate')) === label.slice(4));
  if (queries.length !== 1) return false;
  const [query] = queries;
  const policy = circuit.get(attrFirst(query, 'input'));
  const results = circuit.byType('graph.label_identity_result').filter(wire => attrFirst(wire, 'query') === query.id);
  const receipt = circuit.get('receipt.' + query.id);
  if (policy?.type !== 'graph.label_identity_policy' || attrFirst(policy, 'namespace') !== namespace
      || results.length !== 1 || receipt?.type !== 'exec.receipt' || attrFirst(receipt, 'scope') !== 'syntax_to_plan'
      || attrFirst(receipt, 'activation') !== query.id || attrFirst(receipt, 'operation') !== query.type
      || attrValues(receipt, 'writes').length !== 1 || attrFirst(receipt, 'writes') !== results[0].id) return false;
  const [result] = results;
  const matches = (side, terms) => Number(attrFirst(result, side + '_count')) === Math.min(terms.length, 2)
    && attrFirst(result, side + '_term') === (terms.length === 1 ? namespace + terms[0] : undefined);
  return attrFirst(result, 'status') === (group === 'missing_bare' ? 'unobserved' : group)
    && matches('literal', fullTerms) && matches('alternate', bareTerms);
}

if (values.capture) {
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), rows);
  try {
    for (const { turns: [prompt] } of rows) await reader.parse(prompt);
    reader.save(snapshot, binding);
  } finally { await reader.close(); }
} else {
  const reader = values.controlled ? { name: 'controlled description roles' }
    : replaySyntaxReader(loadSyntaxSnapshot(snapshot), rows, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(values.runtime ?? root, 'src/index.mjs')));
  const app = await createSynthesizer({ sqlitePath: resolve(root, 'knowledge/data/browser.sqlite'), nluReader: reader });
  const results = [];
  try {
    for (const { id, turns: [prompt], words, label, group, style, record, fullTerms, bareTerms } of rows) {
      const nominal = words.map((word, index) =>
        (index === words.length - 1 ? 'head=' : 'dependent=') + JSON.stringify(word)).join(' ');
      const syntax = '@clause syntax.clause form=interrogative auxiliary="Could" subject=$you verb="describe" complement=$term\n'
        + '@you syntax.nominal head="you"\n@term syntax.nominal ' + nominal;
      const { circuit, reply, meta } = await app.createSession().turn(prompt, values.controlled ? { syntaxSopOverride: syntax } : {});
      const [chat] = circuit.byType('chat.reply');
      const lookup = circuit.get(attrFirst(chat, 'source'));
      const step = circuit.get(attrFirst(lookup, 'step'));
      const goal = circuit.get(attrFirst(step, 'goal'));
      const source = circuit.get(record);
      const delivered = circuit.byType('chat.reply').length === 1 && source?.type === 'kb.record'
        && lookup?.type === 'tool.result' && attrFirst(lookup, 'status') === 'found' && attrFirst(lookup, 'relation') === 'description'
        && normalizeLabel(attrFirst(lookup, 'label')) === label.slice(4) && normalizeLabel(attrFirst(goal, 'label')) === label
        && attrValues(lookup, 'evidence').length === 1 && attrFirst(lookup, 'evidence') === record
        && attrFirst(lookup, 'value') === reply && attrFirst(source, 'value') === reply
        && witnessedLookupResult(circuit, lookup) && witnessedRealization(circuit, chat, reply);
      results.push({ id, group, style, reader: meta.nluStatus, status: meta.status,
        graphPairVerified: observedPair(circuit, label, group, fullTerms, bareTerms), bareRecordDelivered: Boolean(delivered) });
    }
    reader.finish?.();
  } finally { await app.close(); }
  const deliveries = {};
  for (const row of results) {
    const group = deliveries[row.group] ??= {};
    group[row.style] = (group[row.style] ?? 0) + Number(row.bareRecordDelivered);
  }
  console.log(JSON.stringify({ seed, mode: values.controlled ? 'controlled' : 'frozen BrainVSS',
    casesPerGroupAndStyle: cases.length / 4, verifiedObservations: results.filter(row => row.graphPairVerified).length, deliveries, results }, null, 2));
}
