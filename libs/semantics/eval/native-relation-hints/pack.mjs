import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { attrFirst as field, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { preserveSemanticGoals } from '../../../planning/src/goal-preservation.mjs';
import { projectNativeSemanticTurn } from '../../src/native-session.mjs';

const world = name => new URL('../../../../knowledge/' + name, import.meta.url);
const path = world('data/browser.sqlite');
const manifest = JSON.parse(readFileSync(world('data/browser-manifest.json'), 'utf8'));
const digest = createHash('sha256');
for await (const chunk of createReadStream(path)) digest.update(chunk);
const sqliteSha256 = digest.digest('hex');
assert.equal(sqliteSha256, manifest.sqliteSha256);

const lexicon = parseSop(readFileSync(world('stages/relation-evidence/lexicon.sop'), 'utf8'));
const db = new DatabaseSync(path, { readOnly: true });
const truth = openKnowledgeStore({ path });
const panel = db.prepare(`SELECT DISTINCT n.uri || t.tail AS subject
  FROM edge e JOIN term t ON t.id=e.s JOIN namespace n ON n.id=t.ns
  JOIN term p ON p.id=e.p JOIN namespace pn ON pn.id=p.ns JOIN graph_sources g ON e.src=g.id
  WHERE pn.uri || p.tail=? AND g.source=? ORDER BY subject LIMIT 384`);
const rank = (predicate, subject) => createHash('sha256').update(JSON.stringify(['native-relation-hints-v1', predicate, subject])).digest('hex');
const exact = (subject, predicate, source) => truth.neighbors(subject, { predicate, source, limit: 1 }).length > 0;
const timing = {};
const typedMembership = 'http://www.wikidata.org/prop/direct/P31';

function compareArms({ property, label, subject, predicate, source, cohort }) {
  const heldOut = cohort === 'masked';
  const observed = exact(subject, predicate, source);
  assert.equal(observed, cohort !== 'open');
  const reads = { exact: 0, profiles: 0, reverse: 0 };
  const knowledgeStore = { ...truth,
    incomingPeerSubjects(...args) {
      reads.reverse++;
      return truth.incomingPeerSubjects(...args);
    },
    neighbors(iri, request) {
      if (request.predicate === undefined) reads.profiles++;
      else reads.exact++;
      if (!heldOut || iri !== subject || request.source !== source) return truth.neighbors(iri, request);
      if (request.predicate === predicate) return [];
      return truth.neighbors(iri, { ...request, limit: 100 }).filter(edge => field(edge, 'predicate') !== predicate)
        .slice(0, request.limit);
    },
  };
  const input = parseSop(`
@current dialogue.current speaker=user position=1
@q syntax.clause form=interrogative verb="is" subject=$wh complement=$property
@wh syntax.nominal head="What"
@property syntax.nominal head=${JSON.stringify(property)} dependent="the"
@owner syntax.nominal head=${JSON.stringify(label)}
@relation syntax.relation from=$property to=$owner marker="of"`);
  const start = performance.now();
  const strict = projectNativeSemanticTurn(input, { knowledgeStore, relationalHintMode: 'mode.strict' });
  const midpoint = performance.now();
  assert.equal(strict.relationHints.hints.length, 0);
  assert.deepEqual([reads.profiles, reads.reverse], [0, 0]);
  const strictExact = reads.exact;
  const exploratory = projectNativeSemanticTurn(input, { knowledgeStore, relationalHintMode: 'mode.exploratory' });
  const end = performance.now();
  timing[cohort] ??= [];
  timing[cohort].push({ strict: midpoint - start, exploratory: end - midpoint });
  assert.equal(reads.exact, strictExact * 2);
  const [receipt] = exploratory.relationReceipts;
  const status = receipt && field(receipt, 'status');
  if (receipt) {
    if (status !== 'budget_exceeded') assert.equal(field(receipt, 'subject'), subject);
    if (cohort === 'present') assert.ok(['supported', 'budget_exceeded'].includes(status));
    else assert.equal(status, 'no_edge', JSON.stringify({ property, label, subject }));
  }
  const { hints } = exploratory.relationHints;
  if (!receipt || cohort === 'present') {
    assert.equal(hints.length, 0);
    assert.deepEqual([reads.profiles, reads.reverse], [0, 0]);
  }
  if (cohort !== 'present') assert.deepEqual(exploratory.relationEvidence, []);
  assert.deepEqual(strict.circuit.wires, exploratory.circuit.wires);
  assert.deepEqual(exploratory.relationHints.circuit.byType('kb.edge'), exploratory.circuit.byType('kb.edge'));
  assert.deepEqual(preserveSemanticGoals(strict.circuit).circuit.wires, preserveSemanticGoals(exploratory.circuit).circuit.wires);
  const advisoryPeers = [];
  assert.ok(hints.length <= Number(field(exploratory.relationHints.policy, 'max_hints_per_route')));
  for (const [index, previous] of hints.slice(0, -1).entries()) {
    const current = hints[index + 1];
    const previousScore = Number(field(previous, 'similarity'));
    const currentScore = Number(field(current, 'similarity'));
    assert.ok(previousScore > currentScore
      || previousScore === currentScore && field(previous, 'peer') < field(current, 'peer'));
  }
  for (const hint of hints) {
    assert.equal(field(hint, 'subject'), subject);
    assert.equal(field(hint, 'predicate'), predicate);
    assert.equal(field(hint, 'source'), source);
    assert.equal(field(hint, 'object'), undefined);
    const peer = field(hint, 'peer');
    assert.notEqual(peer, subject);
    assert.ok(exact(peer, predicate, source));
    advisoryPeers.push(peer);
  }
  assert.equal(new Set(advisoryPeers).size, advisoryPeers.length);
  return { subject, label, status, exploratoryHints: hints.length, verifyingHints: observed ? hints.length : 0,
    exactReadsPerMode: strictExact, extraProfileReads: reads.profiles, extraReverseReads: reads.reverse };
}

function labeled(subjects, namespace) {
  return subjects.map(subject => ({ subject, label: truth.displayLabel(subject) }))
    .filter(({ subject, label }) => label && !/[\r\n]/u.test(label)
      && truth.resolve(label, 2, namespace, 'prefix').join() === subject);
}

function openSubjects(sample, predicate, source, namespace) {
  // Independent hard negatives for this audit. Production retrieval does not need this type predicate.
  const classes = new Set(sample.slice(0, 32).flatMap(subject =>
    truth.neighbors(subject, { predicate: typedMembership, source, limit: 4 }).map(edge => field(edge, 'object'))));
  const pool = new Set([...classes].flatMap(type =>
    truth.neighbors(type, { predicate: typedMembership, source, incoming: true, limit: 64 }).map(edge => field(edge, 'subject'))));
  const sorted = [...pool].map(subject => [subject, rank(predicate, subject)])
    .sort((a, b) => a[1].localeCompare(b[1])).map(([subject]) => subject);
  return labeled(sorted, namespace).filter(({ subject }) => !exact(subject, predicate, source)).slice(0, 8);
}

try {
  const cohorts = ['masked', 'present', 'open'];
  const cases = lexicon.map(declaration => {
    const [property, predicate, source, namespace] = ['head', 'predicate', 'source', 'namespace'].map(slot => field(declaration, slot));
    const sample = panel.all(predicate, source)
      .map(({ subject }) => [subject, rank(predicate, subject)])
      .sort((a, b) => a[1].localeCompare(b[1])).map(([subject]) => subject);
    const positive = labeled(sample.slice(16), namespace).slice(0, 8);
    const live = openSubjects(sample, predicate, source, namespace);
    return { property, predicate, source, sampledSubjects: sample.length, ...Object.fromEntries(cohorts.map(cohort => [
      cohort, (cohort === 'open' ? live : positive).map(item => compareArms({ ...item, property, predicate, source, cohort })),
    ])) };
  });
  const fileDigest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
  const total = Object.fromEntries(cohorts.map(cohort => {
    const targets = cases.flatMap(item => item[cohort]);
    const sum = key => targets.reduce((total, target) => total + target[key], 0);
    const proposed = targets.filter(target => target.exploratoryHints > 0);
    const verifying = proposed.filter(target => target.verifyingHints > 0);
    return [cohort, {
      subjects: targets.length, admittedSubjects: targets.filter(target => target.status).length,
      strictHints: 0, exploratoryHints: sum('exploratoryHints'), verifyingHints: sum('verifyingHints'),
      exploratorySubjectsWithHint: proposed.length, subjectsWithVerifyingTopHint: verifying.length,
      exactReadsPerMode: sum('exactReadsPerMode'), strictExtraReads: 0,
      exploratoryExtraProfileReads: sum('extraProfileReads'), exploratoryExtraReverseReads: sum('extraReverseReads'),
      divergentCanonicalA2: 0, divergentA3: 0, unsupportedAssertedEdges: 0,
    }];
  }));
  console.log(JSON.stringify({
    sqliteSha256,
    runnerSha256: fileDigest(new URL(import.meta.url)),
    policySha256: fileDigest(world('stages/native-relation-hints/policy.sop')),
    routesSha256: fileDigest(world('stages/native-relation-hints/routes.sop')),
    modePolicySha256: fileDigest(world('stages/relational-hint-mode/policy.sop')),
    sourceSha256: Object.fromEntries([...new Set(cases.map(item => item.source))]
      .map(source => [source, db.prepare('SELECT sha256 FROM graph_sources WHERE source=?').get(source).sha256])),
    cases,
    total,
  }, null, 2));
  if (process.argv.includes('--timings')) {
    for (const cohort of cohorts) {
      for (const mode of ['strict', 'exploratory']) {
        const series = timing[cohort].map(row => row[mode]).sort((a, b) => a - b);
        const percentile = fraction => series[Math.ceil(series.length * fraction) - 1]?.toFixed(2);
        console.error(`${cohort} ${mode}: p50 ${percentile(0.5)} ms, p95 ${percentile(0.95)} ms`);
      }
    }
  }
} finally {
  truth.close();
  db.close();
}
