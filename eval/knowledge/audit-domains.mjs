import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { attrFirst } from '../../src/core/sop.mjs';
import { graphIndex, splitTerm } from '../../src/knowledge-pack/graph.mjs';

const probes = JSON.parse(readFileSync(new URL('./domain-probes.json', import.meta.url), 'utf8'));
const defaultDatabase = fileURLToPath(new URL('../../knowledge/data/browser.sqlite', import.meta.url));
const db = new DatabaseSync(process.argv[2] ?? defaultDatabase, { readOnly: true });
const graph = graphIndex(db);
const entityBase = 'http://www.wikidata.org/entity/';
const propBase = 'http://www.wikidata.org/prop/direct/';
const taxonomy = new Set(['P31', 'P105', 'P171', 'P279'].map(id => propBase + id));
const identity = new Set(['P460', 'P1889'].map(id => propBase + id));
const metadata = new Set(['P301', 'P910', 'P973', 'P1151', 'P1343', 'P1424', 'P1659', 'P1687', 'P1753']
  .map(id => propBase + id));
const limit = 48;
const find = db.prepare('SELECT 1 FROM term AS t JOIN namespace AS n ON n.id=t.ns WHERE n.uri=? AND t.tail=?');
const timings = { label: [], outgoing: [], incoming: [], typed: [], pathExpansion: [] };
const sourceRows = db.prepare('SELECT source,edges,sha256 FROM graph_sources ORDER BY source').all();

function measured(kind, operation) {
  const started = performance.now();
  const result = operation();
  timings[kind].push(performance.now() - started);
  return result;
}

function percentile(values, fraction) {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.ceil(sorted.length * fraction) - 1] * 1000) / 1000;
}

function decode(wire) {
  const keys = ['subject', 'predicate', 'object', 'source', 'source_id'];
  return Object.fromEntries(keys.map(key => [key, attrFirst(wire, key)]));
}

function kind(edge) {
  if (taxonomy.has(edge.predicate)) return 'taxonomy';
  if (identity.has(edge.predicate)) return 'identity';
  if (metadata.has(edge.predicate)) return 'metadata';
  return 'informative';
}

function neighbors(iri, incoming) {
  const edges = measured(incoming ? 'incoming' : 'outgoing', () => graph.neighbors(iri, { incoming, limit }));
  return edges.map(decode).filter(edge =>
    edge.subject !== edge.object && edge.predicate.startsWith(propBase) &&
    /^Q[1-9]\d*$/.test(edge.subject.slice(entityBase.length)) &&
    /^Q[1-9]\d*$/.test(edge.object.slice(entityBase.length)) &&
    edge.subject.startsWith(entityBase) && edge.object.startsWith(entityBase));
}

function readEntity([id, label]) {
  const iri = entityBase + id;
  const present = Boolean(find.get(...splitTerm(iri)));
  const resolved = measured('label', () => graph.resolve(label, 100));
  const outgoing = neighbors(iri, false);
  const incoming = neighbors(iri, true);
  const support = [];
  for (const [incomingFlag, rows] of [[false, outgoing], [true, incoming]]) {
    const sample = rows.find(edge => kind(edge) === 'informative') ?? rows[0];
    if (!sample) continue;
    const match = measured('typed', () => graph.neighbors(iri, { incoming: incomingFlag, predicate: sample.predicate, limit }))
      .map(decode).find(edge => Object.keys(sample).every(key => edge[key] === sample[key]));
    if (match) support.push({ direction: incomingFlag ? 'incoming' : 'outgoing', ...match });
  }
  return { id, label, iri, present, exactLabelHit: resolved.includes(iri), outgoing, incoming, support };
}

function pathFor(entities) {
  let best = null;
  let bestScore = -1;
  const expansions = new Map();
  for (const entity of entities) {
    for (const first of entity.outgoing) {
      if (!expansions.has(first.object)) {
        const next = measured('pathExpansion', () => graph.neighbors(first.object, { limit })).map(decode);
        expansions.set(first.object, next);
      }
      for (const second of expansions.get(first.object)) {
        if (second.subject !== first.object || new Set([first.subject, first.object, second.object]).size !== 3 ||
            !second.predicate.startsWith(propBase) || !second.object.startsWith(entityBase)) continue;
        const score = Number(kind(first) === 'informative') + Number(kind(second) === 'informative');
        if (score <= bestScore) continue;
        best = [first, second];
        bestScore = score;
        if (bestScore === 2) return best;
      }
    }
  }
  return best;
}

function auditDomain(domain, tests) {
  const entities = tests.map(readEntity);
  const predicateIds = { taxonomy: new Set(), identity: new Set(), metadata: new Set(), informative: new Set() };
  for (const edge of entities.flatMap(entity => [...entity.outgoing, ...entity.incoming])) {
    predicateIds[kind(edge)].add(edge.predicate.slice(propBase.length));
  }
  const predicates = Object.fromEntries(Object.entries(predicateIds).map(([key, values]) => [key, [...values].sort()]));
  const path = pathFor(entities);
  const metrics = {
    probes: entities.length,
    entitiesPresent: entities.filter(row => row.present).length,
    exactLabelHits: entities.filter(row => row.exactLabelHit).length,
    typedOutgoing: entities.filter(row => row.support.some(edge => edge.direction === 'outgoing')).length,
    typedIncoming: entities.filter(row => row.support.some(edge => edge.direction === 'incoming')).length,
    informativePredicates: predicates.informative.length,
    twoHopPath: Boolean(path),
    fullyInformativePath: Boolean(path?.every(edge => kind(edge) === 'informative')),
  };
  const topologyPass = metrics.entitiesPresent === entities.length && metrics.typedOutgoing === entities.length && metrics.typedIncoming === entities.length &&
    metrics.informativePredicates >= 2 && metrics.twoHopPath;
  const reached = entities.filter(entity => entity.present && entity.exactLabelHit && entity.support.length);
  const evidence = new Set(reached.flatMap(entity => entity.support.map(edge => JSON.stringify([edge.source, edge.source_id]))));
  const targetCoverage = {
    namedEntitiesReached: reached.length,
    distinctEvidenceRecords: evidence.size,
    informativePredicates: predicates.informative.length,
    twoHopPath: Boolean(path),
    pass: reached.length >= 2 && evidence.size >= 2 && predicates.informative.length >= 3 && Boolean(path),
  };
  return {
    domain, targetCoverage, topologyPass, endToEndPass: topologyPass && metrics.exactLabelHits === entities.length, metrics, predicates, path,
    entities: entities.map(({ outgoing, incoming, ...entity }) => ({
      ...entity, outgoingReturned: outgoing.length, incomingReturned: incoming.length,
    })),
  };
}

function diseaseOntologyCheck() {
  const crossRef = 'urn:sop:disease-ontology:wikidata-disease-id-cross-reference';
  const subClass = 'http://www.w3.org/2000/01/rdf-schema#subClassOf';
  const expressionPrefix = 'urn:sop:disease-ontology:owl-expression:';
  const namedDoidPrefix = 'http://purl.obolibrary.org/obo/DOID_';
  return probes.medicine.map(([qid, label]) => {
    const maps = graph.neighbors(entityBase + qid, { predicate: crossRef, limit }).map(decode);
    const resolved = graph.resolve(label, 100);
    const paths = maps.flatMap(first => graph.neighbors(first.object, { predicate: subClass, limit })
      .map(decode).filter(second => second.object.startsWith(namedDoidPrefix))
      .map(second => [first, second]));
    const expressionPaths = maps.flatMap(first => graph.neighbors(first.object, { predicate: subClass, limit })
      .map(decode).filter(second => second.object.startsWith(expressionPrefix))
      .flatMap(second => graph.neighbors(second.object, { limit }).map(decode).map(third => [first, second, third])));
    return {
      qid, label, directDiseaseLabels: resolved.filter(iri => iri.startsWith(namedDoidPrefix)),
      mappings: maps, firstNamedSuperclassPath: paths[0] ?? null,
      exampleRestriction: expressionPaths.find(path => path[2].predicate.endsWith('#someValuesFrom')) ?? null,
    };
  });
}

try {
  const domains = Object.entries(probes).map(([domain, tests]) => auditDomain(domain, tests));
  const latencyMs = Object.fromEntries(Object.entries(timings).map(([name, values]) => [name, {
    queries: values.length, p50: percentile(values, 0.5), p95: percentile(values, 0.95),
  }]));
  console.log(JSON.stringify({ limit, sourceRows, domains, diseaseOntology: diseaseOntologyCheck(), latencyMs }, null, 2));
} finally {
  db.close();
}
