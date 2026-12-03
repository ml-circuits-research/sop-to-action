import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { createGunzip } from 'node:zlib';
import { Circuit } from '../../../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, formatSop, parseSop } from '../../../../kernel/src/sop.mjs';
import { normalizeLabel, openKnowledgeStore } from '../../../../knowledge/src/index.mjs';
import { createNativeSemanticSession } from '../../../src/native-session.mjs';
import { openConversationHistory } from '../../../../memory/src/history.mjs';
import { loadNativeDialogues } from '../../natural-dialogues/native-inputs.mjs';

const base = new URL('../../../../../knowledge/', import.meta.url);
const database = new URL('data/browser.sqlite', base);
const source = 'wikidata5m';
const propertyNamespace = 'http://www.wikidata.org/prop/direct/';
const entityNamespace = 'http://www.wikidata.org/entity/';
const sha256 = value => createHash('sha256').update(value).digest('hex');
const storePath = new URL('data/browser-inputs/wikidata_english.labels.sop.gz', base);
const read = name => parseSop(readFileSync(new URL(name, base), 'utf8'));
const reviewed = read('stages/relation-evidence/lexicon.sop');
const scopePolicy = read('stages/native-relation-evidence/catalog.sop');
const propertyOwnerPolicy = read('stages/native-relation-evidence/participant-policy.sop');
const lexicalGuards = read('stages/participant-options/catalog.sop').filter(({ type }) =>
  type === 'sem.participant_excluded_heads' || type === 'sem.participant_reference_form');
const scopeRules = loadGraphRules(new URL('stages/native-relation-evidence/scope.sop', base));
const requestRules = loadGraphRules(new URL('stages/native-relation-evidence/request.sop', base));
const propertyOwnerRules = loadGraphRules(new URL('stages/native-relation-evidence/participant.sop', base));
const schema = new SchemaValidator([new URL('schema/semantic/relation-evidence.sop', base)]);
const { makeWire } = new Circuit();

async function readEnglishPropertyLabels() {
  const labels = [];
  const digest = createHash('sha256');
  const stream = createReadStream(storePath).pipe(createGunzip());
  for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
    digest.update(line + '\n');
    if (!line.includes('term="' + propertyNamespace)) continue;
    const [wire] = parseSop(line);
    const predicate = field(wire, 'term');
    assert.equal(wire.type, 'kb.label');
    assert.equal(field(wire, 'source'), 'wikidata_english');
    assert.equal(field(wire, 'source_id'), predicate);
    if (!/^P[1-9][0-9]*$/u.test(predicate.slice(propertyNamespace.length))) continue;
    const label = normalizeLabel(field(wire, 'text'));
    assert.ok(label);
    labels.push({ predicate, label, preferred: field(wire, 'preferred') === 'true' });
  }
  return { labels, digest: digest.digest('hex') };
}

function dbEvidence() {
  const db = new DatabaseSync(database, { readOnly: true });
  try {
    const labelSource = db.prepare("SELECT sha256 FROM label_sources WHERE source='wikidata_english'").get();
    const indexed = db.prepare(`SELECT n.uri || t.tail AS predicate, a.label
      FROM namespace n JOIN term t ON t.ns=n.id JOIN alias a ON a.term=t.id
      WHERE n.uri=? AND a.origin IN ('wikidata_english', 'wikidata5m')`).all(propertyNamespace)
      .filter(row => /^P[1-9][0-9]*$/u.test(row.predicate.slice(propertyNamespace.length)));
    const observed = db.prepare(`SELECT n.uri || t.tail AS predicate, count(*) AS edges
      FROM edge e JOIN graph_sources g ON g.id=e.src JOIN term t ON t.id=e.p JOIN namespace n ON n.id=t.ns
      WHERE g.source=? AND n.uri=? GROUP BY e.p`).all(source, propertyNamespace);
    return { indexed, observed, digest: labelSource.sha256 };
  } finally {
    db.close();
  }
}

function deriveCatalog(labelRows, indexed, observed, preferredOnly) {
  const predicatesByLabel = new Map();
  for (const { label, predicate } of indexed) {
    assert.equal(normalizeLabel(label), label);
    const predicates = predicatesByLabel.get(label) ?? new Set();
    predicates.add(predicate);
    predicatesByLabel.set(label, predicates);
  }
  const edgeCount = new Map(observed.map(({ predicate, edges }) => [predicate, edges]));
  const reviewedByHead = new Map(reviewed.map(wire => [normalizeLabel(field(wire, 'head')), field(wire, 'predicate')]));
  const entries = new Map();
  const diagnostics = { sourceRows: 0, unindexedRows: 0, ambiguousRows: 0, noGraphPredicateRows: 0,
    existingReviewedRows: 0, reviewedConflicts: 0, generatedRows: 0, generatedPredicates: 0 };
  for (const { label, predicate, preferred } of labelRows) {
    if (preferredOnly && !preferred) continue;
    diagnostics.sourceRows++;
    const indexedPredicates = predicatesByLabel.get(label);
    if (!indexedPredicates?.has(predicate)) diagnostics.unindexedRows++;
    else if (indexedPredicates.size !== 1) diagnostics.ambiguousRows++;
    else if (!edgeCount.get(predicate)) diagnostics.noGraphPredicateRows++;
    else if (reviewedByHead.has(label)) {
      if (reviewedByHead.get(label) === predicate) diagnostics.existingReviewedRows++;
      else diagnostics.reviewedConflicts++;
    } else {
      entries.set(label, makeWire('catalog.generated.' + sha256(JSON.stringify([label, predicate])), 'relation.lexeme', {
        head: label, predicate, namespace: entityNamespace, source,
      }, { head: 'string', predicate: 'string', namespace: 'string' }));
    }
  }
  const catalog = [...entries.values()].sort((left, right) => left.id.localeCompare(right.id));
  assert.equal(schema.validate(catalog, { strictUnknownTypes: true }).ok, true);
  diagnostics.generatedRows = catalog.length;
  diagnostics.generatedPredicates = new Set(catalog.map(wire => field(wire, 'predicate'))).size;
  return { catalog, diagnostics, digest: sha256(formatSop(catalog)) };
}

const statusCounters = () => ({ supported: 0, ambiguous_label: 0, unmatched_label: 0, no_edge: 0, budget_exceeded: 0 });
const counts = () => ({ conversations: 0, turns: 0, lexicalTurns: 0, lexicalHeads: 0, generatedLexicalTurns: 0,
  generatedLexicalHeads: 0, directlyGoalOwnedTurns: 0, directlyGoalOwnedHeads: 0, generatedGoalOwnedHeads: 0,
  generatedGoalOwnedHeadsWithOf: 0, scopeTurns: 0, scopes: 0, generatedScopes: 0,
  generatedReferentialScopes: 0, generatedReferentialScopesWithPriorSyntax: 0, directRequests: 0, historicalRequests: 0,
  openScopes: 0, supportedScopes: 0, tiedScopes: 0, verifiedEdgeJoins: 0, generatedVerifiedEdgeJoins: 0,
  receiptReasons: statusCounters(), noEdgeReceiptReasons: statusCounters() });

function observe(store, request, scope, lookup) {
  const lexeme = lookup.get(field(scope, 'lexeme'));
  const { predicate, source, namespace } = Object.fromEntries(['predicate', 'source', 'namespace']
    .map(slot => [slot, field(lexeme, slot)]));
  const terms = store.resolve(field(request, 'label'), 2, namespace, 'prefix');
  if (!terms.length) return { status: 'unmatched_label', edges: [] };
  if (terms.length > 1) return { status: 'ambiguous_label', edges: [] };
  const [subject] = terms;
  assert.ok(subject.startsWith(namespace));
  const edges = store.neighbors(subject, { predicate, source, limit: 17 });
  if (edges.length > 16) return { status: 'budget_exceeded', edges: [] };
  if (!edges.length) return { status: 'no_edge', edges };
  for (const edge of edges) {
    assert.equal(edge.type, 'kb.edge');
    assert.equal(field(edge, 'subject'), subject);
    assert.equal(field(edge, 'predicate'), predicate);
    assert.equal(field(edge, 'source'), source);
    assert.ok(field(edge, 'source_id'));
  }
  return { status: 'supported', edges };
}

const authoritative = await readEnglishPropertyLabels();
const graph = dbEvidence();
assert.equal(graph.digest, authoritative.digest);
const preferred = deriveCatalog(authoritative.labels, graph.indexed, graph.observed, true);
const labelsAndAliases = deriveCatalog(authoritative.labels, graph.indexed, graph.observed, false);
const [requestedCatalog, ...extra] = process.argv.slice(2);
if (extra.length || (requestedCatalog && !['--preferred-sop', '--alias-sop'].includes(requestedCatalog))) {
  throw new Error('Expected --preferred-sop, --alias-sop, or no arguments for the cohort comparison');
}
if (requestedCatalog) {
  const { catalog } = requestedCatalog === '--preferred-sop' ? preferred : labelsAndAliases;
  console.log(formatSop([...reviewed, ...catalog]));
  process.exit(0);
}
const { conversations, provenance } = loadNativeDialogues();
const [compressed, uncompressed] = provenance.source;
const variants = [
  { name: 'reviewed', catalog: reviewed },
  { name: 'reviewedPlusPreferred', catalog: [...reviewed, ...preferred.catalog] },
  { name: 'reviewedPlusRecordedEnglishAliases', catalog: [...reviewed, ...labelsAndAliases.catalog] },
].map(variant => ({ ...variant, byHead: new Map(variant.catalog.map(wire => [normalizeLabel(field(wire, 'head')), wire])),
  totals: counts(), byPool: {} }));
const isGenerated = id => id.startsWith('catalog.generated.');
const store = openKnowledgeStore({ path: database });
const noEdges = { resolve: (...args) => store.resolve(...args), neighbors: () => [] };
const history = openConversationHistory();
assert.ok(store.graphAvailable);
try {
  for (const { key, pool, rows } of conversations) {
    const turns = rows.map(row => parseSop(row.parse.sop ?? ''));
    const session = createNativeSemanticSession({ history, sessionId: key });
    const sqliteControl = createNativeSemanticSession({ history, sessionId: key + '/sqlite-control', knowledgeStore: store });
    for (const variant of variants) {
      variant.totals.conversations++;
      (variant.byPool[pool] ??= counts()).conversations++;
    }
    for (const [index, syntax] of turns.entries()) {
      const input = { position: index + 1, speaker: 'user', syntax };
      const native = session.turn(input);
      const baseline = sqliteControl.turn(input);
      assert.deepEqual(baseline.roots, native.roots);
      assert.deepEqual(baseline.outcome, native.outcome);
      const syntaxById = new Map(syntax.map(wire => [wire.id, wire]));
      const goalNominals = new Set(native.roots.flatMap(goal => {
        const clause = syntaxById.get(field(goal, 'clause'));
        return ['subject', 'complement'].flatMap(slot => attrValues(clause, slot));
      }));
      const nominals = syntax.filter(wire => wire.type === 'syntax.nominal');
      for (const variant of variants) {
        const matched = nominals.flatMap(wire => {
          const lexeme = variant.byHead.get(normalizeLabel(field(wire, 'head')));
          return lexeme ? [[wire, lexeme]] : [];
        });
        const selected = [...new Map(matched.map(([, wire]) => [wire.id, wire])).values()];
        const projected = runGraphProgram([...native.circuit.wires, ...scopePolicy, ...propertyOwnerPolicy, ...lexicalGuards
          .filter(wire => !native.circuit.get(wire.id)), ...selected], [...scopeRules, ...propertyOwnerRules, ...requestRules],
        { addressScope: 'catalog_width' }).wires;
        const scopes = projected.filter(wire => wire.type === 'sem.native_relation_scope');
        const scopeById = new Map(scopes.map(scope => [scope.id, scope]));
        const propertySites = projected.filter(wire => wire.type === 'sem.participant_site' && field(wire, 'slot') === 'property_owner');
        const generatedReferential = scopes.filter(scope => isGenerated(field(scope, 'lexeme')) && propertySites.some(site =>
          field(site, 'goal') === field(scope, 'goal') && field(site, 'relation') === field(scope, 'relation')));
        const requests = projected.filter(wire => wire.type === 'sem.native_relation_request');
        // The reviewed arm checks that independent scope and explicit lookup
        // interventions reproduce the production control for this corpus.
        if (variant.name === 'reviewed') {
          const comparable = rows => rows.map(wire => [
            field(wire, 'property'), field(wire, 'owner'), field(wire, 'relation'), field(wire, 'lexeme'),
          ]).sort();
          assert.deepEqual(comparable(scopes), comparable(baseline.relationScopes));
          assert.equal(requests.length, baseline.relationRequests.length);
        }
        const eligible = new Map(scopes.map(wire => [wire.id, new Set()]));
        const lookups = new Map(selected.map(wire => [wire.id, wire]));
        const observations = requests.map(request => {
          const scope = scopeById.get(field(request, 'scope'));
          const observation = observe(store, request, scope, lookups);
          const control = observe(noEdges, request, scope, lookups);
          assert.deepEqual(control.edges, []);
          const generated = isGenerated(field(scope, 'lexeme'));
          for (const edge of observation.edges) eligible.get(scope.id).add(field(edge, 'subject'));
          return { ...observation, generated, control: control.status };
        });
        if (variant.name === 'reviewed') assert.deepEqual(observations.map(row => row.status).sort(),
          baseline.relationReceipts.map(wire => field(wire, 'status')).sort());
        const owned = matched.filter(([wire]) => goalNominals.has(wire.id));
        const generatedMatches = matched.filter(([, wire]) => isGenerated(wire.id));
        for (const count of [variant.totals, variant.byPool[pool]]) {
          count.turns++;
          count.lexicalTurns += Number(matched.length > 0);
          count.lexicalHeads += matched.length;
          count.generatedLexicalTurns += Number(generatedMatches.length > 0);
          count.generatedLexicalHeads += generatedMatches.length;
          count.directlyGoalOwnedTurns += Number(owned.length > 0);
          count.directlyGoalOwnedHeads += owned.length;
          count.generatedGoalOwnedHeads += owned.filter(([, wire]) => isGenerated(wire.id)).length;
          count.generatedGoalOwnedHeadsWithOf += owned.filter(([nominal, wire]) => isGenerated(wire.id)
            && syntax.some(edge => edge.type === 'syntax.relation' && field(edge, 'from') === nominal.id
              && attrValues(edge, 'marker').some(marker => marker.toLowerCase() === 'of'))).length;
          count.scopeTurns += Number(scopes.length > 0);
          count.scopes += scopes.length;
          count.generatedScopes += scopes.filter(wire => isGenerated(field(wire, 'lexeme'))).length;
          count.generatedReferentialScopes += generatedReferential.length;
          if (turns.slice(0, index).some(wires => wires.length)) {
            count.generatedReferentialScopesWithPriorSyntax += generatedReferential.length;
          }
          count.directRequests += requests.filter(wire => field(wire, 'origin') === 'explicit').length;
          count.historicalRequests += requests.filter(wire => field(wire, 'origin') === 'history').length;
          for (const subjects of eligible.values()) {
            count[subjects.size > 1 ? 'tiedScopes' : subjects.size ? 'supportedScopes' : 'openScopes']++;
          }
          for (const observation of observations) {
            count.receiptReasons[observation.status]++;
            count.noEdgeReceiptReasons[observation.control]++;
            count.verifiedEdgeJoins += observation.edges.length;
            if (observation.generated) count.generatedVerifiedEdgeJoins += observation.edges.length;
          }
        }
      }
    }
  }
} finally {
  history.close();
  store.close();
}
for (const variant of variants) assert.equal(variant.totals.turns, 1358);
const dbDigest = createHash('sha256');
for await (const bytes of createReadStream(database)) dbDigest.update(bytes);
console.log(JSON.stringify({
  corpus: { nativePack: provenance.sha256, compressed, uncompressed }, sqlite: dbDigest.digest('hex'), englishLabelStream: authoritative.digest,
  source: { indexedDirectPropertyLabels: graph.indexed.length, observedPredicates: graph.observed.length },
  generated: {
    preferred: { ...preferred.diagnostics, digest: preferred.digest },
    labelsAndAliases: { ...labelsAndAliases.diagnostics, digest: labelsAndAliases.digest },
  },
  arms: Object.fromEntries(variants.map(({ name, catalog, totals, byPool }) => [name, { catalogRows: catalog.length, totals, byPool }])),
}, null, 2));
