import assert from 'node:assert/strict';
import { isCalibration, summarizeArm } from './modes.mjs';
import { trainSignatures } from '../type-relation-support/signature.mjs';

const outgoingOnly = ({ incoming, ...subject }) => subject;
const typeAblated = subject => ({ ...subject, types: [] });

export function runModeExperiment({
  db, modePolicy, policyId, source, sourceId, releaseSha256, iri, cases, peers, encode, excluded,
  minSupport, maxEdges, membership, timings,
}) {
  assert.ok(modePolicy.sources.includes(source));
  const bytesStart = performance.now();
  const incoming = db.prepare(`SELECT DISTINCT p FROM edge INDEXED BY edge_in
    WHERE o=? AND src=? AND (s<>? OR p<>?) ORDER BY p LIMIT ?`);
  const direction = (profile, masked) => ({
    ...profile,
    incoming: incoming.all(profile.subject, sourceId, profile.subject, masked ?? -1, maxEdges + 1)
      .map(row => row.p).filter(predicate => !excluded.has(predicate)),
  });
  const directional = (profile, masked) => {
    const result = direction(profile, masked);
    return { ...result, incoming: result.incoming.length <= maxEdges ? result.incoming : [] };
  };
  const ready = peers.map(peer => directional(peer));
  const rankers = {
    typed_directional: trainSignatures(ready, minSupport, { support: true }),
    relational_outgoing: trainSignatures(ready.map(peer => typeAblated(outgoingOnly(peer))), minSupport,
      { requireKnownType: false, support: true }),
    relational_directional: trainSignatures(ready.map(typeAblated), minSupport, { requireKnownType: false, support: true }),
  };
  const cold = new Map();
  function coldRank(subject) {
    const key = JSON.stringify([...subject.types].sort((a, b) => a - b));
    if (!cold.has(key)) {
      const types = new Set(subject.types);
      const disjoint = ready.filter(peer => peer.types.every(type => !types.has(type)));
      cold.set(key, trainSignatures(disjoint.map(typeAblated), minSupport, { requireKnownType: false, support: true }));
    }
    return cold.get(key);
  }
  const names = [...Object.keys(rankers), 'relational_cold_type'];
  const rows = Object.fromEntries(names.map(name => [name, []]));
  const rankedCap = Math.max(...modePolicy.k);
  const totalRankTrainingMs = performance.now() - bytesStart;
  let coldTrainingMs = 0;
  for (const item of cases) {
    const subjectIri = iri(item.s);
    const observed = item.truth.filter(predicate => !excluded.has(predicate));
    const full = directional({ ...encode(item.s, observed), subject: item.s });
    const masked = directional({ ...full, predicates: full.predicates.filter(predicate => predicate !== item.masked) }, item.masked);
    const crossTypeSupported = full.types.length > 0;
    const coldStart = performance.now();
    const inspectedCold = crossTypeSupported ? coldRank(full) : undefined;
    coldTrainingMs += performance.now() - coldStart;
    for (const name of names) {
      const rank = rankers[name] ?? inspectedCold;
      const input = name === 'typed_directional' ? masked : typeAblated(masked);
      const live = name === 'typed_directional' ? full : typeAblated(full);
      const view = name === 'relational_outgoing' ? outgoingOnly : value => value;
      const start = performance.now();
      const ranked = rank?.(view(input), rankedCap) ?? [];
      const ms = performance.now() - start;
      const liveRanks = rank?.(view(live), rankedCap) ?? [];
      assert.ok(liveRanks.every(candidate => !item.truth.includes(candidate.predicate)));
      rows[name].push({
        target: item.masked, subject: subjectIri, id: item.s, truth: item.truth, masked, full, ms, ranked, live: liveRanks,
        calibration: isCalibration(modePolicy, policyId, subjectIri),
        crossTypeUnsupported: name === 'relational_cold_type' && !crossTypeSupported,
      });
    }
  }
  const sourceIdQuery = db.prepare('SELECT prefix FROM graph_sources WHERE id=?');
  const { prefix } = sourceIdQuery.get(sourceId);
  const readEdge = ['s', 'o'].map(endpoint => db.prepare(`SELECT s,p,o,k,ev FROM edge
    WHERE ${endpoint}=? AND p=? AND src=? ORDER BY rowid LIMIT 1`));
  const citation = (edge, role) => ({
    id: source + '.' + edge.k, source, sourceId: prefix + edge.ev,
    subject: iri(edge.s), predicate: iri(edge.p), object: iri(edge.o), role,
  });
  const readMembership = db.prepare('SELECT s,p,o,k,ev FROM edge WHERE s=? AND p=? AND o=? AND src=? ORDER BY rowid LIMIT 1');
  const provenance = (row, candidate, live, arm) => {
    const top = readEdge[0].get(candidate.exemplar, candidate.predicate, sourceId);
    assert.ok(top && top.s !== row.id);
    const input = live ? row.full : row.masked;
    const context = [];
    const incomingPredicates = arm === 'relational_outgoing' ? [] : input.incoming;
    for (const [i, [direction, predicates]] of [['outgoing', input.predicates], ['incoming', incomingPredicates]].entries()) {
      for (const predicate of predicates.slice(0, modePolicy.evidenceLimit)) {
        const edge = readEdge[i].get(row.id, predicate, sourceId);
        if (edge && (live || edge.s !== row.id || edge.p !== row.target)) context.push(citation(edge, direction));
      }
    }
    if (arm === 'typed_directional') {
      for (const type of input.types.slice(0, modePolicy.evidenceLimit)) {
        const edge = readMembership.get(row.id, membership, type, sourceId);
        if (edge) context.push(citation(edge, 'type'));
      }
    }
    return { training: citation(top, 'training'), context };
  };
  const scope = { name: source, releaseSha256, packSha256: modePolicy.packSha256, policy: policyId };
  const result = Object.fromEntries(names.map(name => {
    const summarizeRows = rows[name].map(row => ({
      ...row, truth: row.truth.map(iri), target: iri(row.target),
      ranked: row.ranked.map(candidate => ({ ...candidate, term: candidate.predicate, predicate: iri(candidate.predicate) })),
      live: row.live.map(candidate => ({ ...candidate, term: candidate.predicate, predicate: iri(candidate.predicate) })),
    }));
    const summary = summarizeArm(modePolicy, scope, summarizeRows,
      (row, candidate, live) => provenance(row, { ...candidate, predicate: candidate.term }, live, name), timings);
    const used = rankers[name];
    return [name, {
      ...summary,
      indexBytes: used ? used.indexBytes()
        : [...cold.values()].reduce((size, rank) => {
          const current = rank.indexBytes();
          return { prototypes: size.prototypes + current.prototypes, roleMemory: size.roleMemory + current.roleMemory };
        }, { prototypes: 0, roleMemory: 0 }),
    }];
  }));
  return {
    source, releaseSha256, targets: cases.length, coldTypeModels: cold.size, result,
    ...(timings ? { timingsMs: { prepare: Number(totalRankTrainingMs.toFixed(2)), coldTypeTrain: Number(coldTrainingMs.toFixed(2)) } } : {}),
  };
}
