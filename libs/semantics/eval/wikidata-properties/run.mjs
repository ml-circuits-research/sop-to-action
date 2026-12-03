import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { curatedNativePropertyLexicon } from '../../src/native-property-catalog.mjs';
import { projectNativeRelationEvidence } from '../../src/native-relation-evidence.mjs';
import { officialNativeCases } from '../native-event-frames/source.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { controlledProbes, controlledReads, reading } from './controls.mjs';

const { values: flags } = parseArgs({ options: { 'require-index': { type: 'boolean' }, 'controls-only': { type: 'boolean' }, details: { type: 'boolean' },
  pack: { type: 'string' } } });
const pack = flags.pack ? pathToFileURL(resolve(flags.pack)) : new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);
const hash = createHash('sha256');
for await (const bytes of createReadStream(pack)) hash.update(bytes);
const sqliteSha256 = hash.digest('hex');
const store = openKnowledgeStore({ path: pack });
const checked = store.sopCatalog?.available ?? false;
if (flags['require-index']) assert.equal(checked, true, 'No active SQLite SOP property index');
const options = [
  ['curated', {}],
  ['exact', { propertyCatalog: 'wikidata5m' }],
  ['possessive', { propertyCatalog: 'wikidata5m', propertyShapes: 'of-and-possessive' }],
];
const countsForArm = () => ({ turns: 0, hits: 0, proposals: 0, candidateTurns: 0, candidates: 0, scopeTurns: 0,
  scopes: 0, requests: 0, observedProbes: 0, provisionalEdges: 0, verifiedEdges: 0,
  storeResolves: 0, forwardQueries: 0, reverseQueries: 0, maxSelectedDeclarations: 0, scopeMarkers: {} });
const counts = {};
const details = {};
const proofs = {};
const pins = {};
const curatedHeads = new Set(curatedNativePropertyLexicon.map(wire => field(wire, 'head').toLowerCase()));

function project(input, priorFrames, settings) {
  const calls = { storeResolves: 0, forwardQueries: 0, reverseQueries: 0 };
  const knowledgeStore = {
    graphAvailable: store.graphAvailable, sopCatalog: store.sopCatalog,
    resolve(...args) { calls.storeResolves++; return store.resolve(...args); },
    neighbors(anchor, options) {
      calls[options.incoming ? 'reverseQueries' : 'forwardQueries']++;
      return store.neighbors(anchor, options);
    },
  };
  const result = projectNativeRelationEvidence(input, { knowledgeStore, priorFrames, ...settings });
  const catalogue = result.propertyCatalogSelection;
  const candidates = result.propertyCandidates ?? [];
  const probes = result.propertyProbes ?? [];
  const observations = result.propertyObservations ?? [];
  const scopeMarkers = {};
  for (const row of [...candidates, ...result.relationScopes]) {
    const marker = field(result.circuit.get(field(row, 'policy')), 'marker');
    scopeMarkers[marker] = (scopeMarkers[marker] ?? 0) + 1;
  }
  for (const row of candidates) assert.equal(field(row, 'direction'), 'unresolved');
  for (const row of observations) {
    const witness = result.circuit.get(field(row, 'probe'));
    assert.equal(field(row, field(witness, 'direction') === 'incoming' ? 'object' : 'subject'), field(witness, 'term'));
    assert.equal(field(witness, 'status'), 'observed');
  }
  assert.ok(result.circuit.byType('kb.edge').every(edge =>
    result.relationReceipts.some(receipt => attrValues(receipt, 'edge').includes(edge.id))));
  const curatedHit = input.some(wire => wire.type === 'syntax.nominal'
    && curatedHeads.has(field(wire, 'head')?.toLowerCase()));
  return { turns: 1, hits: Number(catalogue ? catalogue.heads > 0 : curatedHit), proposals: catalogue?.declarations ?? 0,
    candidateTurns: Number(candidates.length > 0), candidates: candidates.length,
    scopeTurns: Number(result.relationScopes.length > 0), scopes: result.relationScopes.length,
    requests: result.relationRequests.length, observedProbes: probes.filter(x => field(x, 'status') === 'observed').length,
    provisionalEdges: observations.length, verifiedEdges: result.relationEvidence.length,
    maxSelectedDeclarations: catalogue?.declarations ?? 0, ...calls, scopeMarkers };
}

function turn(pool, key, native, position, speaker, prior) {
  let id = 'property.replay.current';
  while (native.some(wire => wire.id === id)) id += '.next';
  const input = [...native, { id, type: 'dialogue.current', attrs: { speaker: [speaker], position: [String(position)] } }];
  const arms = counts[pool] ??= Object.fromEntries(options.map(([name]) => [name, countsForArm()]));
  for (const [arm, settings] of options) {
    const report = project(input, prior, settings);
    for (const [field, value] of Object.entries(report)) {
      if (field === 'scopeMarkers') {
        for (const [marker, n] of Object.entries(value)) arms[arm][field][marker] = (arms[arm][field][marker] ?? 0) + n;
      } else if (field === 'maxSelectedDeclarations') {
        arms[arm][field] = Math.max(arms[arm][field], value);
      } else arms[arm][field] += value;
    }
    if (flags.details && (report.candidates || report.scopes)) (details[pool] ??= []).push({ key, arm, ...report });
  }
}

let indexedDeclarations;
try {
  if (checked) {
    const world = 'wikidata5m';
    const declarations = store.sopCatalog.find({ world, type: 'relation.lexeme', limit: 650 });
    const fixture = parseSop(readFileSync(new URL('../../../../knowledge/data/wikidata5m/property-names.sop', import.meta.url), 'utf8'));
    assert.equal(declarations.length, 642);
    assert.deepEqual(new Map(declarations.map(wire => [wire.id, wire])), new Map(fixture.map(wire => [wire.id, wire])));
    const schema = store.sopCatalog.declarations(world, 'relation.lexeme');
    assert.equal(schema.length, 5);
    const source = store.sopCatalog.source(world, declarations[0].id);
    assert.equal(source.path, 'data/wikidata5m/property-names.sop');
    assert.equal(source.sha256, 'ac083c835a71da306931fa479ba36dc0031245dd197a6723efede3f5b05979d5');
    indexedDeclarations = { lexical: declarations.length, schema: schema.length, source: source.path, sha256: source.sha256 };
  }
  for (const row of [...controlledReads, ...controlledProbes]) {
    const report = project(reading(row.property, row.owner), [], options[1][1]);
    assert.ok(checked ? store.sopCatalog.find({ world: 'wikidata5m', type: 'relation.lexeme',
      whereFolded: { head: row.property }, limit: 16 }).some(wire => field(wire, 'predicate').endsWith('/' + row.pid)) : true);
    if (row.direction) {
      assert.deepEqual([report.provisionalEdges, report.verifiedEdges, report.forwardQueries, report.reverseQueries],
        [row.observed, 0, 1, 1]);
    } else assert.deepEqual([report.provisionalEdges, report.verifiedEdges, report.forwardQueries, report.reverseQueries],
      [0, row.observed, 1, 0]);
    proofs[row.pid + '/' + row.owner] = report;
  }
  if (!flags['controls-only']) {
    const official = officialNativeCases();
    pins.official = official.source;
    for (const { item } of official.fixtures) {
      const { syntax, position, speaker } = item.current;
      turn(item.pool, item.id, syntax, position, speaker, item.prior.map(frame => ({
        ...frame, id: item.pool + '/' + item.id + '/m' + frame.position,
      })));
    }
    const natural = loadNativeDialogues();
    pins.natural = natural.provenance;
    for (const conversation of natural.conversations) {
      const prior = [];
      for (const row of conversation.rows) {
        const syntax = parseSop(row.parse.sop ?? '');
        const key = conversation.key + '/m' + row.position;
        turn('natural', key, syntax, row.position, 'user', prior);
        prior.push({ id: key, position: row.position, speaker: 'user', syntax });
      }
    }
    const transfer = new URL('../official-benchmarks/ifeval/transfer/', import.meta.url);
    const encoded = readFileSync(new URL('native.json.gz', transfer));
    const manifest = JSON.parse(readFileSync(new URL('manifest.json', transfer), 'utf8'));
    pins.transfer = createHash('sha256').update(encoded).digest('hex');
    assert.equal(pins.transfer, manifest.compressedSha256);
    const { rows } = JSON.parse(gunzipSync(encoded));
    for (const { id, frames: [frame] } of rows) turn('transfer', id, parseSop(frame.sop ?? ''), 1, 'user', []);
    for (const [pool, turns] of Object.entries({ arc: 100, mtbench: 160, ifeval: 220, natural: 1358, transfer: 321 })) {
      assert.ok(Object.values(counts[pool]).every(report => report.turns === turns));
    }
  }
} finally {
  store.close();
}
console.log(JSON.stringify({ sqliteSha256, indexedSop: checked, ...(indexedDeclarations ? { indexedDeclarations } : {}), pins, counts, proofs, ...(flags.details ? { details } : {}) }, null, 2));
