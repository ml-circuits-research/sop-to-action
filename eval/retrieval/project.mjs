import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Circuit } from '../../src/core/circuit.mjs';
import { SchemaValidator } from '../../src/core/schema-validator.mjs';
import { attrFirst, formatSop, parseSop } from '../../src/core/sop.mjs';
import { digest } from '../external/sample.mjs';

const schemaPath = fileURLToPath(new URL('./schema.sop', import.meta.url));
const catalogPath = new URL('./capabilities.sop', import.meta.url);
const validator = new SchemaValidator([schemaPath]);
const methods = ['bm25', 'dense', 'hybrid'];
const hash = /^[a-f0-9]{64}$/u;
const requestId = /^[A-Za-z0-9_.-]{1,128}$/u;

function requireSchema(wires, referenceWires = []) {
  const result = validator.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!result.ok) throw new Error('Invalid retrieval wire: ' + JSON.stringify(result.violations[0]));
}

export function loadCapabilities(source = readFileSync(catalogPath, 'utf8')) {
  const wires = parseSop(source);
  requireSchema(wires);
  // Type validation also recognizes candidate wires, so explicitly restrict the catalog.
  if (!wires.length || new Set(wires.map(({ id }) => id)).size !== wires.length
      || wires.some((wire) => wire.type !== 'retrieval.capability' || !attrFirst(wire, 'title').trim()
        || !attrFirst(wire, 'text').trim())) throw new Error('Invalid retrieval capability inventory');
  return { wires, digest: digest(source) };
}

function modelIdentity(report, method) {
  const sqlite = report.versions?.sqlite;
  if (method !== 'dense' && !/^\d+\.\d+\.\d+$/u.test(sqlite ?? '')) {
    throw new Error('Missing SQLite version for ' + method);
  }
  const lexical = 'sqlite-fts5-porter-unicode61@' + sqlite;
  if (method === 'bm25') return lexical;
  const model = report.model;
  const files = Array.isArray(model?.files) ? model.files : [];
  const modelFile = files.find((file) => typeof file?.name === 'string' && file.name.endsWith('.onnx'));
  const tokenizer = files.find((file) => file?.name === 'tokenizer.json');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u.test(model?.repo ?? '')
      || !/^[a-f0-9]{40}$/u.test(model.revision ?? '')
      || !hash.test(modelFile?.sha256 ?? '') || !hash.test(tokenizer?.sha256 ?? '')) {
    throw new Error('Missing pinned ONNX model identity for ' + method);
  }
  const dense = 'onnx:' + model.repo + '@' + model.revision + '#' + modelFile.sha256 + '+' + tokenizer.sha256;
  return method === 'dense' ? dense : lexical + '|' + dense;
}

/** Project reported ranks for one request. The returned wires are evidence, not an executable plan. */
export function projectCandidates(report, request, catalog = loadCapabilities()) {
  if (typeof request !== 'string' || !requestId.test(request)) throw new Error('Expected a stable retrieval request ID');
  if (report?.descriptorDigest !== catalog.digest) throw new Error('Ranking and catalog digests differ');
  const present = Object.keys(report.methods ?? {});
  if (!present.length || present.some((method) => !methods.includes(method))) throw new Error('Unknown retrieval ranker');
  const circuit = new Circuit();
  const wires = [];
  for (const method of methods.filter((name) => present.includes(name))) {
    const rows = report.methods[method]?.rows;
    if (!Array.isArray(rows)) throw new Error('Expected ranking rows for ' + method);
    const matches = rows.filter((row) => row?.id === request);
    if (matches.length !== 1 || !Array.isArray(matches[0].ranks)) throw new Error('Expected one observed ranking for ' + method);
    const model = modelIdentity(report, method);
    const seen = new Set();
    let previous = Infinity;
    for (const [index, { id, score }] of matches[0].ranks.entries()) {
      if (seen.has(id) || typeof score !== 'number' || !Number.isFinite(score) || score > previous
          || (method !== 'dense' && score < 0)) throw new Error('Malformed observed rank for ' + method);
      previous = score;
      seen.add(id);
      wires.push(circuit.makeWire('candidate.' + request + '.' + method + '.' + (index + 1), 'retrieval.candidate', {
        capability: id, request, rank: index + 1, method, model, catalog: catalog.digest, score,
      }, { capability: 'ref', request: 'string', model: 'string', catalog: 'string' }));
    }
  }
  requireSchema(wires, catalog.wires);
  return wires;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 4) throw new Error('Usage: node eval/retrieval/project.mjs RANKINGS.json REQUEST_ID');
  const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  console.log(formatSop(projectCandidates(report, process.argv[3])));
}
