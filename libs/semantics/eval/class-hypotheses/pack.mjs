import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { attrFirst as field, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { replay } from './replay.mjs';

const world = name => new URL('../../../../knowledge/' + name, import.meta.url);
const path = world('data/browser.sqlite');
const manifest = JSON.parse(readFileSync(world('data/browser-manifest.json'), 'utf8'));
const digest = createHash('sha256');
for await (const chunk of createReadStream(path)) digest.update(chunk);
const sqliteSha256 = digest.digest('hex');
assert.equal(sqliteSha256, manifest.sqliteSha256);

const policyFile = world('stages/class-hypotheses/policy.sop');
const [policy] = parseSop(readFileSync(policyFile, 'utf8'));
const source = field(policy, 'source');
const typePredicate = field(policy, 'type_predicate');
const budget = Number(field(policy, 'max_evidence'));
const minimum = Number(field(policy, 'min_shared_anchors'));
const entity = 'http://www.wikidata.org/entity/';
const scopes = {
  people: 'Q5', film: 'Q11424', book: 'Q571', organisation: 'Q43229', business: 'Q4830453',
  settlement: 'Q486972', river: 'Q4022', road: 'Q34442', taxon: 'Q16521', television: 'Q5398426',
};

const store = openKnowledgeStore({ path });
const rank = (scope, subject) => createHash('sha256').update(JSON.stringify(['class-hypotheses-v1', scope, subject])).digest('hex');
const deterministic = (scope, subjects) => [...new Set(subjects)].map(subject => [subject, rank(scope, subject)])
  .sort((a, b) => a[1].localeCompare(b[1])).map(([subject]) => subject);
const features = profile => profile.filter(edge => field(edge, 'predicate') !== typePredicate);
const types = profile => [...new Set(profile.filter(edge => field(edge, 'predicate') === typePredicate).map(edge => field(edge, 'object')))].sort();
const profile = subject => store.neighbors(subject, { source, limit: budget + 1 });
const ready = edges => edges.length <= budget && new Set(features(edges).map(edge =>
  JSON.stringify([field(edge, 'predicate'), field(edge, 'object')]))).size >= minimum;
const timings = { masked: [], open: [] };

function selectMembers(scope, classIri) {
  const rows = store.neighbors(classIri, { source, predicate: typePredicate, incoming: true, limit: 100 });
  return deterministic(scope, rows.map(row => field(row, 'subject')))
    .map(subject => ({ subject, edges: profile(subject) })).filter(({ edges }) => ready(edges) && types(edges).includes(classIri))
    .slice(0, 12);
}

function selectOpen(scope, members) {
  const candidates = members.slice(0, 4).flatMap(({ edges }) => features(edges).slice(0, 3)).flatMap(edge =>
    store.neighbors(field(edge, 'object'), {
      source, predicate: field(edge, 'predicate'), incoming: true, limit: 100,
    }).map(row => field(row, 'subject')));
  return deterministic(scope, candidates).map(subject => ({ subject, edges: profile(subject) }))
    .filter(({ subject, edges }) => ready(edges) && types(edges).length === 0
      && !store.neighbors(subject, { source, predicate: typePredicate, limit: 1 }).length)
    .slice(0, 8);
}

function compare({ subject, edges }, cohort, maskedType) {
  const known = types(edges);
  const evidence = maskedType ? edges.filter(edge =>
    field(edge, 'predicate') !== typePredicate || field(edge, 'object') !== maskedType) : edges;
  const { hypotheses, reads, strictMs, exploratoryMs } = replay({ subject, source, evidence, policy, store });
  timings[cohort].push({ strictMs, exploratoryMs });
  const visible = types(evidence);
  assert.ok(hypotheses.every(classIri => !visible.includes(classIri)));
  return { subject, visibleTypes: visible, hypotheses, verified: hypotheses.filter(classIri => known.includes(classIri)),
    ...(maskedType && { maskedType }), reads };
}

try {
  const seenOpen = new Set();
  const cases = Object.entries(scopes).map(([scope, id]) => {
    const classIri = entity + id;
    const members = selectMembers(scope, classIri);
    const open = selectOpen(scope, members).filter(({ subject }) => {
      if (seenOpen.has(subject)) return false;
      seenOpen.add(subject);
      return true;
    });
    return { scope, classIri, masked: members.map(member => compare(member, 'masked', classIri)),
      open: open.map(member => compare(member, 'open')) };
  });
  const hashFile = file => createHash('sha256').update(readFileSync(file)).digest('hex');
  const total = Object.fromEntries(['masked', 'open'].map(cohort => {
    const rows = cases.flatMap(item => item[cohort]);
    return [cohort, {
      subjects: rows.length, withVisibleType: rows.filter(row => row.visibleTypes.length > 0).length,
      suggestions: rows.reduce((sum, row) => sum + row.hypotheses.length, 0),
      verified: rows.reduce((sum, row) => sum + row.verified.length, 0),
      subjectsWithHypotheses: rows.filter(row => row.hypotheses.length > 0).length,
      subjectsWithMultipleHypotheses: rows.filter(row => row.hypotheses.length > 1).length,
      hitAt1: rows.filter(row => row.hypotheses[0] && row.hypotheses[0] === row.maskedType).length,
      hitAt3: rows.filter(row => row.hypotheses.includes(row.maskedType)).length,
      reverseReads: rows.reduce((sum, row) => sum + row.reads.reverse, 0),
      profileReads: rows.reduce((sum, row) => sum + row.reads.profiles, 0),
      strictReads: 0, unsupportedAddedEdges: 0,
    }];
  }));
  const maskedByVisibleTypes = Object.fromEntries([false, true].map(known => {
    const rows = cases.flatMap(item => item.masked).filter(row => Boolean(row.visibleTypes.length) === known);
    return [known ? 'some' : 'none', {
      subjects: rows.length,
      hitAt1: rows.filter(row => row.hypotheses[0] === row.maskedType).length,
      hitAt3: rows.filter(row => row.hypotheses.includes(row.maskedType)).length,
    }];
  }));
  console.log(JSON.stringify({
    sqliteSha256,
    policySha256: hashFile(policyFile),
    routesSha256: hashFile(world('stages/class-hypotheses/routes.sop')),
    runnerSha256: hashFile(new URL(import.meta.url)),
    cases, total, maskedByVisibleTypes,
  }, null, 2));
  if (process.argv.includes('--timings')) {
    for (const [cohort, rows] of Object.entries(timings)) {
      for (const mode of ['strictMs', 'exploratoryMs']) {
        const ordered = rows.map(row => row[mode]).sort((a, b) => a - b);
        const p = ratio => ordered[Math.ceil(ordered.length * ratio) - 1]?.toFixed(2);
        console.error(`${cohort} ${mode}: p50 ${p(0.5)} ms, p95 ${p(0.95)} ms`);
      }
    }
  }
} finally {
  store.close();
}
