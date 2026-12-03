import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues } from '../../../kernel/src/sop.mjs';
import { splitTerm } from '../../src/graph.mjs';
import { createTypeRelationSupport, relationSupportCatalog } from '../../src/type-relation-support.mjs';
import { trainSignatures } from './signature.mjs';
import { loadModePolicy, modePolicySha256 } from '../relational-vsa/modes.mjs';
import { runModeExperiment } from '../relational-vsa/experiment.mjs';

const { values } = parseArgs({ options: { timings: { type: 'boolean' }, modes: { type: 'boolean' }, path: { type: 'string' } } });
const data = new URL('../../../../knowledge/data/', import.meta.url);
const path = values.path ?? new URL('browser.sqlite', data);
const modePolicy = values.modes ? loadModePolicy() : undefined;
const archivedDigest = '132643fb0d64c2de2e81fcc5dd59eaf0dd650fb609fd07331f88671237632ba5';
const expected = modePolicy?.packSha256 ?? archivedDigest;
const hash = createHash('sha256');
for await (const chunk of createReadStream(path)) hash.update(chunk);
const sqliteSha256 = hash.digest('hex');
assert.equal(sqliteSha256, expected);
const db = new DatabaseSync(path, { readOnly: true });
const term = db.prepare('SELECT t.id FROM term t JOIN namespace n ON t.ns=n.id WHERE n.uri=? AND t.tail=?');
const str = db.prepare('SELECT n.uri || t.tail AS iri FROM term t JOIN namespace n ON t.ns=n.id WHERE t.id=?');
const iri = id => str.get(id).iri;
const typeCounts = db.prepare('SELECT o, count(*) AS n FROM edge WHERE p=? AND src=? GROUP BY o');
const counts = db.prepare(`SELECT count(*) AS edges, count(DISTINCT s) AS subjects,
  count(DISTINCT o) AS types FROM edge WHERE p=? AND src=?`);
const relationKinds = db.prepare('SELECT count(DISTINCT p) AS n FROM edge WHERE src=?');
const relations = db.prepare(`SELECT p, count(DISTINCT s) AS n FROM edge WHERE src=?
  AND s NOT IN (SELECT value FROM json_each(?)) GROUP BY p ORDER BY n DESC, p`);
const member = db.prepare('SELECT DISTINCT s FROM edge INDEXED BY edge_in WHERE o=? AND p=? AND src=?');
const outgoing = db.prepare('SELECT DISTINCT p FROM edge INDEXED BY edge_out WHERE s=? AND src=?');
const typeLabels = db.prepare('SELECT DISTINCT o FROM edge INDEXED BY edge_out WHERE s=? AND p=? AND src=? LIMIT ?');
const hashOrder = id => createHash('sha256').update(iri(id)).digest('hex');
const selection = (rows, key) => rows.map(row => [row, hashOrder(row[key])]).sort((a, b) => a[1].localeCompare(b[1])).map(([row]) => row);
const result = {};
const timings = {};
try {
  for (const policy of relationSupportCatalog()) {
    const started = performance.now();
    const source = field(policy, 'source');
    const row = db.prepare('SELECT id, sha256, edges FROM graph_sources WHERE source=?').get(source);
    const predicate = term.get(...splitTerm(field(policy, 'membership'))).id;
    const excluded = new Set([predicate, ...attrValues(policy, 'exclude').map(value => term.get(...splitTerm(value))?.id)]);
    const inventory = typeCounts.all(predicate, row.id);
    const max = Number(field(policy, 'max_members'));
    const min = Number(field(policy, 'min_members'));
    const cohorts = inventory.filter(type => type.n > min && type.n <= max);
    const selected = selection(cohorts, 'o').slice(0, 24);
    const cases = [];
    const used = new Set();
    for (const type of selected) {
      for (const { s } of selection(member.all(type.o, predicate, row.id), 's')) {
        if (used.has(s)) continue;
        const truth = outgoing.all(s, row.id).map(edge => edge.p);
        const eligible = selection(truth.filter(p => !excluded.has(p)).map(p => ({ p })), 'p');
        if (!eligible.length) continue;
        cases.push({ s, truth, masked: eligible[0].p });
        used.add(s);
        break;
      }
    }

    const profile = createTypeRelationSupport(db, policy);
    const holdout = cases.map(item => iri(item.s));
    const ranked = relations.all(row.id, JSON.stringify([...used])).filter(entry => !excluded.has(entry.p));
    const cap = Number(field(policy, 'candidates'));
    const maxTypes = Number(field(policy, 'max_types'));
    const maxEdges = Number(field(policy, 'max_edges'));
    const encode = (subject, predicates) => {
      const types = typeLabels.all(subject, predicate, row.id, maxTypes + 1).map(type => type.o);
      return { types: types.length <= maxTypes && predicates.length <= maxEdges ? types : [], predicates };
    };
    const trainingIds = new Set(selected.flatMap(type => member.all(type.o, predicate, row.id).map(member => member.s)));
    const trainStart = performance.now();
    const peers = [...trainingIds].filter(id => !used.has(id)).map(id => ({ ...encode(id,
      outgoing.all(id, row.id).map(edge => edge.p).filter(p => !excluded.has(p))), subject: id })).filter(peer => peer.types.length);
    if (modePolicy) {
      result[policy.id] = runModeExperiment({ db, modePolicy, policyId: policy.id, source, sourceId: row.id,
        releaseSha256: row.sha256, iri, cases, peers, encode, excluded,
        minSupport: Number(field(policy, 'min_support')), maxEdges, membership: predicate, timings: values.timings });
      continue;
    }
    const signatures = trainSignatures(peers, Number(field(policy, 'min_support')));
    const signatureTrainingMs = Math.round(performance.now() - trainStart);
    const signature = { trainingPeers: peers.length, withCandidates: 0, candidateSlots: 0, hitAt1: 0, hitAt3: 0,
      visibleDuplicates: 0, unseenTypeCandidates: signatures({ types: [-1], predicates: [] }, cap).length };
    const scored = { targets: cases.length, withCandidates: 0, candidateSlots: 0, hitAt1: 0, hitAt3: 0,
      sourceFrequencyHitAt3: 0, visibleDuplicates: 0, untypedCandidates: 0, liveCandidateSlots: 0, liveExamples: [] };
    const latencies = [];
    const signatureLatencies = [];
    for (const item of cases) {
      const visible = new Set(item.truth.filter(p => p !== item.masked).map(iri));
      const target = iri(item.s);
      const maskedPredicate = iri(item.masked);
      const queryStart = performance.now();
      const { candidates, circuit } = profile.suggest(target, { holdout, maskedPredicate });
      latencies.push(performance.now() - queryStart);
      const suggestions = candidates.map(wire => field(wire, 'predicate'));
      scored.withCandidates += Number(suggestions.length > 0);
      scored.candidateSlots += suggestions.length;
      scored.hitAt1 += Number(suggestions[0] === maskedPredicate);
      scored.hitAt3 += Number(suggestions.includes(maskedPredicate));
      scored.visibleDuplicates += suggestions.filter(p => visible.has(p)).length;
      const baseline = ranked.map(entry => iri(entry.p)).filter(p => !visible.has(p)).slice(0, cap);
      scored.sourceFrequencyHitAt3 += Number(baseline.includes(maskedPredicate));
      const heldOut = encode(item.s, item.truth.filter(p => p !== item.masked && !excluded.has(p)));
      const signatureStart = performance.now();
      const hinted = signatures(heldOut, cap);
      signatureLatencies.push(performance.now() - signatureStart);
      signature.withCandidates += Number(hinted.length > 0);
      signature.candidateSlots += hinted.length;
      signature.hitAt1 += Number(hinted[0]?.predicate === item.masked);
      signature.hitAt3 += Number(hinted.some(row => row.predicate === item.masked));
      signature.visibleDuplicates += hinted.filter(row => heldOut.predicates.includes(row.predicate)).length;
      assert.ok(candidates.every(wire => wire.type === 'kb.relation_lookup_candidate'
        && field(circuit.get(field(wire, 'support')), 'release_digest') === row.sha256));
      const live = profile.suggest(target, { holdout });
      scored.liveCandidateSlots += live.candidates.length;
      const liveTruth = item.truth.map(iri);
      assert.ok(live.candidates.every(wire => !liveTruth.includes(field(wire, 'predicate'))));
      if (scored.liveExamples.length < 2 && live.candidates.length) {
        scored.liveExamples.push({ target, candidate: field(live.candidates[0], 'predicate'),
          support: field(live.circuit.get(field(live.candidates[0], 'support')), 'supporting_members') });
      }
    }
    scored.untypedCandidates = profile.suggest('urn:untyped:relation-induction-audit').candidates.length;
    assert.equal(scored.visibleDuplicates + scored.untypedCandidates, 0);
    assert.equal(signature.visibleDuplicates + signature.unseenTypeCandidates, 0);
    result[policy.id] = {
      source, releaseDigest: row.sha256, sourceEdges: row.edges, relationKinds: relationKinds.get(row.id).n,
      typeMemberships: counts.get(predicate, row.id),
      cohortsWithinBudget: cohorts.length,
      cohortsOverBudget: inventory.filter(type => type.n > max).length,
      ...scored,
      signature,
    };
    latencies.sort((a, b) => a - b);
    signatureLatencies.sort((a, b) => a - b);
    timings[policy.id] = {
      auditMs: Math.round(performance.now() - started),
      p50QueryMs: Number(latencies[Math.floor(latencies.length / 2)]?.toFixed(2) ?? 0),
      maxQueryMs: Number((latencies.at(-1) ?? 0).toFixed(2)),
      signatureTrainingMs,
      signatureQueryP50Ms: Number(signatureLatencies[Math.floor(signatureLatencies.length / 2)]?.toFixed(2) ?? 0),
      signatureQueryMaxMs: Number((signatureLatencies.at(-1) ?? 0).toFixed(2)),
    };
  }
} finally { db.close(); }
const policySha256 = createHash('sha256').update(readFileSync(
  new URL('../../../../knowledge/stages/type-relation-support/catalog.sop', import.meta.url),
)).digest('hex');
console.log(JSON.stringify({ sqliteSha256, policySha256, ...(modePolicy ? { modePolicySha256 } : {}), result,
  ...(values.timings && !modePolicy ? { timingsMs: timings } : {}) }, null, 2));
