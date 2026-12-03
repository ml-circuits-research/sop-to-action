import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { projectNativeRelationEvidence } from '../../src/native-relation-evidence.mjs';
import { reading } from './controls.mjs';

const { values } = parseArgs({ options: { pack: { type: 'string' } } });
const pack = values.pack ?? new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);
const store = openKnowledgeStore({ path: pack });
const db = new DatabaseSync(pack, { readOnly: true });
const world = 'wikidata5m';
const edgeFields = ['subject', 'predicate', 'object', 'source', 'source_id'];

try {
  assert.ok(store.sopCatalog?.available, 'An indexed browser pack is required');
  const declarations = store.sopCatalog.find({ world, type: 'relation.lexeme', limit: 643 });
  assert.equal(declarations.length, 642);
  const byPredicate = new Map(declarations.map(wire => [field(wire, 'predicate'), wire]));
  assert.equal(byPredicate.size, declarations.length);
  const curatedLexemes = parseSop(readFileSync(
    new URL('../../../../knowledge/stages/relation-evidence/lexicon.sop', import.meta.url), 'utf8'));
  const lexicalInventory = Map.groupBy([...curatedLexemes, ...declarations],
    wire => field(wire, 'head').toLowerCase());
  const packHash = createHash('sha256');
  for await (const chunk of createReadStream(pack)) packHash.update(chunk);

  const samples = db.prepare(`
    WITH first_labeled_edge AS (
      SELECT e.p AS predicate_id, MIN(e.rowid) AS edge_id
      FROM edge e JOIN graph_sources g ON g.id = e.src AND g.source = ?
      JOIN preferred_label l ON l.term = e.s
      GROUP BY e.p
    )
    SELECT sn.uri || s.tail AS subject, pn.uri || p.tail AS predicate,
           oname.uri || o.tail AS object, l.display AS label, g.source,
           g.prefix || e.ev AS source_id
    FROM first_labeled_edge selected JOIN edge e ON e.rowid = selected.edge_id
    JOIN graph_sources g ON g.id = e.src
    JOIN term s ON s.id = e.s JOIN namespace sn ON sn.id = s.ns
    JOIN term p ON p.id = e.p JOIN namespace pn ON pn.id = p.ns
    JOIN term o ON o.id = e.o JOIN namespace oname ON oname.id = o.ns
    JOIN preferred_label l ON l.term = e.s
  `).all(world);
  const bySample = new Map(samples.map(row => [row.predicate, row]));
  const corroborate = db.prepare(`
    SELECT 1 AS present FROM graph_sources g JOIN edge e ON e.src = g.id
    JOIN term s ON s.id = e.s JOIN namespace sn ON sn.id = s.ns
    JOIN term p ON p.id = e.p JOIN namespace pn ON pn.id = p.ns
    JOIN term o ON o.id = e.o JOIN namespace oname ON oname.id = o.ns
    WHERE g.source = ? AND e.k = substr(?, length(g.prefix) + 1)
      AND g.prefix || e.ev = ?
      AND sn.uri || s.tail = ? AND pn.uri || p.tail = ? AND oname.uri || o.tail = ?
  `);

  function explain(result, sample) {
    const lexemePredicate = row => field(result.circuit.get(field(row, 'lexeme')), 'predicate');
    const scopes = result.relationScopes.filter(row => lexemePredicate(row) === sample.predicate);
    const allCandidates = result.propertyCandidates ?? [];
    const candidates = allCandidates.filter(row => lexemePredicate(row) === sample.predicate);
    const ownership = row => ['goal', 'clause', 'property', 'owner', 'relation', 'slot'].map(key => field(row, key)).join(' ');
    const lexicalAlternatives = allCandidates.filter(row => field(row, 'reason') === 'lexical_ambiguity');
    const competingPredicates = new Set();
    for (const [owner, alternatives] of Map.groupBy(lexicalAlternatives, ownership)) {
      const predicates = new Set(alternatives.map(lexemePredicate));
      assert.ok(predicates.size > 1, 'Lexical ambiguity requires distinct predicate IDs');
      assert.ok(result.relationScopes.every(row => ownership(row) !== owner),
        'A lexical ambiguity cannot admit a directed scope for either predicate');
      if (predicates.has(sample.predicate)) for (const predicate of predicates) competingPredicates.add(predicate);
    }
    const scopeIds = new Set(scopes.map(row => row.id));
    const requestIds = new Set(result.relationRequests.filter(row => scopeIds.has(field(row, 'scope'))).map(row => row.id));
    const receipts = result.relationReceipts.filter(row => requestIds.has(field(row, 'request')));
    const candidateIds = new Set(candidates.map(row => row.id));
    const probes = (result.propertyProbes ?? []).filter(row => candidateIds.has(field(row, 'candidate')));
    const probeById = new Map(probes.map(row => [row.id, row]));
    const receiptById = new Map(receipts.map(row => [row.id, row]));
    const verified = new Map();
    for (const evidence of result.relationEvidence.filter(row => requestIds.has(field(row, 'request')))) {
      const receipt = receiptById.get(field(evidence, 'receipt'));
      const edge = result.circuit.get(field(evidence, 'edge'));
      assert.equal(field(receipt, 'status'), 'supported');
      assert.equal(field(receipt, 'request'), field(evidence, 'request'));
      assert.ok(attrValues(receipt, 'edge').includes(edge.id));
      assert.equal(field(edge, 'subject'), field(receipt, 'subject'));
      verified.set(edge.id, edge);
    }
    assert.deepEqual([...verified.keys()].sort(), [...new Set(receipts.flatMap(row => attrValues(row, 'edge')))].sort());
    const verifiedEdges = [...verified.values()];
    const provisional = (result.propertyObservations ?? []).filter(row => probeById.has(field(row, 'probe')));
    for (const candidate of candidates) assert.equal(field(candidate, 'direction'), 'unresolved');
    for (const row of provisional) {
      const probe = probeById.get(field(row, 'probe'));
      const endpoint = field(probe, 'direction') === 'incoming' ? 'object' : 'subject';
      assert.equal(field(row, endpoint), sample.subject);
      assert.equal(field(probe, 'status'), 'observed');
    }
    for (const row of [...verifiedEdges, ...provisional]) {
      const [subject, predicate, object, source, evidence] = edgeFields.map(key => field(row, key));
      assert.equal(predicate, sample.predicate);
      assert.equal(source, world);
      assert.ok(corroborate.get(source, evidence, evidence, subject, predicate, object),
        `Uncorroborated evidence ${evidence} for ${predicate}`);
    }
    return {
      disposition: scopes.length ? 'verified_scope'
        : competingPredicates.size ? 'provisional_lexical_ambiguity'
        : candidates.length ? 'provisional_direction_unresolved' : 'no_scope',
      competingPredicates: [...competingPredicates].sort(),
      verifiedScopes: scopes.length,
      provisionalCandidates: candidates.length,
      receipts: receipts.map(row => field(row, 'status')),
      probes: probes.map(row => ({ direction: field(row, 'direction'), status: field(row, 'status') })),
      corroboratedVerifiedEdges: verifiedEdges.length,
      corroboratedProvisionalEdges: provisional.length,
      sampledEdgeReturned: [...verifiedEdges, ...provisional].some(row => edgeFields.every(key => field(row, key) === sample[key])),
      otherDirectedPredicateScopes: result.relationScopes.length - scopes.length,
      otherPredicateMatches: result.relationScopes.length + (result.propertyCandidates?.length ?? 0) - scopes.length - candidates.length,
    };
  }

  const rows = [...byPredicate].map(([predicate, declaration]) => {
    const head = field(declaration, 'head');
    const sample = bySample.get(predicate);
    const row = { predicate, head, declaration: declaration.id, sample: sample ?? null };
    if (!sample) return row;
    // Observe resolution separately so an absent scope cannot hide owner ambiguity.
    const resolved = store.resolve(sample.label, 2, field(declaration, 'namespace'), 'prefix');
    row.anchor = resolved.length > 1 ? 'ambiguous_label'
      : !resolved.length ? 'unmatched_label' : resolved[0] === sample.subject ? 'sampled_subject' : 'different_subject';
    const input = reading(head, sample.label);
    for (const [arm, options] of Object.entries({ curated: {}, indexed: { propertyCatalog: world } })) {
      const result = projectNativeRelationEvidence(input, { knowledgeStore: store, ...options });
      if (arm === 'indexed') assert.equal(result.propertyCatalogSelection.provider, 'indexed_sop');
      row[arm] = explain(result, sample);
    }
    const lexicalPredicates = [...new Set(lexicalInventory.get(head.toLowerCase()).map(wire => field(wire, 'predicate')))].sort();
    if (lexicalPredicates.length > 1) {
      assert.equal(row.indexed.verifiedScopes + row.indexed.otherDirectedPredicateScopes, 0,
        'Indexed strategy emitted an oriented scope despite competing entries for the supplied head');
      if (row.curated.verifiedScopes + row.curated.otherDirectedPredicateScopes) {
        assert.deepEqual(row.indexed.competingPredicates, lexicalPredicates,
          'Indexed strategy lost competing predicate IDs for the licensed grammatical shape');
      }
    }
    return row;
  });

  const count = values => Object.fromEntries(
    [...Map.groupBy(values, value => value)].sort(([a], [b]) => a.localeCompare(b))
      .map(([value, matches]) => [value, matches.length]));
  const summary = Object.fromEntries(['curated', 'indexed'].map(arm => {
    const reports = rows.flatMap(row => row[arm] ? [row[arm]] : []);
    return [arm, {
      dispositions: count(rows.map(row => row[arm]?.disposition ?? 'no_labeled_anchor')),
      receipts: count(reports.flatMap(report => report.receipts)),
      probes: count(reports.flatMap(report => report.probes.map(probe => `${probe.direction}:${probe.status}`))),
      verifiedObservationCases: reports.filter(report => report.corroboratedVerifiedEdges).length,
      provisionalObservationCases: reports.filter(report => report.corroboratedProvisionalEdges).length,
      sampledEdgeReturned: reports.filter(report => report.sampledEdgeReturned).length,
      otherDirectedPredicateCases: reports.filter(report => report.otherDirectedPredicateScopes).length,
      otherPredicateMatchCases: reports.filter(report => report.otherPredicateMatches).length,
      corroboratedVerifiedEdges: reports.reduce((sum, report) => sum + report.corroboratedVerifiedEdges, 0),
      corroboratedProvisionalEdges: reports.reduce((sum, report) => sum + report.corroboratedProvisionalEdges, 0),
    }];
  }));
  console.log(JSON.stringify({ sqliteSha256: packHash.digest('hex'), declarations: rows.length,
    anchors: count(rows.map(row => row.anchor ?? 'no_labeled_anchor')), summary, rows }, null, 2));
} finally {
  db.close();
  store.close();
}
