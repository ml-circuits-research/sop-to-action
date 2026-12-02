import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Circuit } from '../../../src/core/circuit.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { seed as originalSeed, select as selectOriginal } from '../information-transfer/select.mjs';
import { seed, select } from './select.mjs';
import { inspect } from './oracle.mjs';

const { values } = parseArgs({ options: {
  runtime: { type: 'string', default: fileURLToPath(new URL('../../../', import.meta.url)) },
} });
const { createSynthesizer } = await import(pathToFileURL(resolve(values.runtime, 'src/index.mjs')).href);

function fixtures(rows) {
  const circuit = new Circuit();
  for (const row of rows) {
    if (!row.fact) continue;
    for (const [id, label, text] of [
      [`fact.${row.id}`, row.label, row.fact],
      [`decoy.head.${row.id}`, row.label.split(' ').at(0), 'This decoy is licensed only for the first word.'],
      [`decoy.qualification.${row.id}`, row.label.split(' ').at(-1), 'This decoy is licensed only for the last word.'],
    ]) {
      if (id.startsWith('decoy.') && label === row.label) continue;
      circuit.addWire(circuit.makeWire(id, 'kb.record', {
        label, relation: row.relation, value: text, source_id: id,
        source: id.startsWith('fact.') ? 'qualified-information-transfer' : 'qualified-information-decoy',
      }, { label: 'string', value: 'string', source_id: 'string' }));
    }
  }
  return circuit.wires;
}

async function run(selection, sampleSeed, annotationFile, snapshotFile) {
  const { rows, manifestDigest } = selection;
  const goldBytes = readFileSync(new URL(annotationFile, import.meta.url));
  const gold = JSON.parse(goldBytes);
  if (gold.manifestDigest !== manifestDigest || rows.length !== gold.cases.length
      || rows.some((row, i) => row.id !== gold.cases[i].id || row.promptDigest !== gold.cases[i].promptDigest)) {
    throw new Error('The annotated targets do not match the frozen selection');
  }
  const annotations = gold.cases.map(row => ({ ...row, track: row.control ? 'control' : row.track,
    ...(row.track === 'paragraph' && { fact: row.fact + '\n\nThis separate paragraph must stay outside the reply.' }) }));
  const snapshot = loadSyntaxSnapshot(fileURLToPath(new URL(snapshotFile, import.meta.url)));
  const reader = replaySyntaxReader(snapshot, rows, { pool: 'wildchat-1m', manifestDigest, percent: 100, sampleSeed, nlu: 'brainvss' });
  const app = await createSynthesizer({ nluReader: reader, storage: 'memory', records: fixtures(annotations) });
  const results = [];
  try {
    for (const [i, { turns: [raw] }] of rows.entries()) {
      const turn = await app.createSession().turn(raw);
      results.push({ ...inspect(annotations[i], raw, turn), group: annotations[i].group });
    }
    reader.finish();
  } finally { await app.close(); }

  const groups = {};
  for (const row of results) {
    const result = groups[row.track] ??= { total: 0, readerUnscored: 0, routed: 0, executed: 0,
      exact: 0, lexical: 0, clauseScope: 0, delivery: 0, complete: 0 };
    result.total++;
    result.readerUnscored += Number(row.reader !== 'ok');
    result.routed += Number(row.observed.length > 0);
    result.executed += Number(row.results > 0);
    for (const check of ['exact', 'lexical', 'clauseScope', 'delivery', 'complete']) result[check] += Number(row[check] === true);
  }
  return { gold: digest(goldBytes), reader: snapshot.parseDigest, groups, results };
}

console.log(JSON.stringify({
  original: await run(selectOriginal(), originalSeed, './original.json', '../information-transfer/brainvss.json'),
  natural: await run(select(), seed, './gold.json', './brainvss.json'),
}, null, 2));
