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

function compareArms(peers, property, label, subject, predicate, source) {
  assert.ok(truth.neighbors(subject, { predicate, source, limit: 1 }).length);
  let reads = 0;
  const knowledgeStore = { ...truth, neighbors(iri, request) {
    if (request.predicate === undefined) reads++;
    if (iri !== subject || request.source !== source) return truth.neighbors(iri, request);
    if (request.predicate === predicate) return [];
    return truth.neighbors(iri, { ...request, limit: 100 }).filter(edge => field(edge, 'predicate') !== predicate)
      .slice(0, request.limit);
  } };
  const input = parseSop(`
@current dialogue.current speaker=user position=1
@q syntax.clause form=interrogative verb="is" subject=$wh complement=$property
@wh syntax.nominal head="What"
@property syntax.nominal head=${JSON.stringify(property)} dependent="the"
@owner syntax.nominal head=${JSON.stringify(label)}
@relation syntax.relation from=$property to=$owner marker="of"`);
  const strict = projectNativeSemanticTurn(input, { knowledgeStore, relationalHintMode: 'mode.strict', relationalHintPeers: peers });
  assert.equal(strict.relationHints.hints.length, 0);
  assert.equal(reads, 0);
  const exploratory = projectNativeSemanticTurn(input, { knowledgeStore, relationalHintMode: 'mode.exploratory', relationalHintPeers: peers });
  const [receipt] = exploratory.relationReceipts;
  if (receipt) {
    assert.equal(field(receipt, 'status'), 'no_edge', JSON.stringify({ property, label, subject }));
    assert.equal(field(receipt, 'subject'), subject);
  } else {
    assert.equal(exploratory.relationHints.hints.length, 0);
    assert.equal(reads, 0);
  }
  assert.deepEqual(exploratory.relationEvidence, []);
  assert.deepEqual(strict.circuit.wires, exploratory.circuit.wires);
  assert.deepEqual(exploratory.relationHints.circuit.byType('kb.edge'), exploratory.circuit.byType('kb.edge'));
  assert.deepEqual(preserveSemanticGoals(strict.circuit).circuit.wires, preserveSemanticGoals(exploratory.circuit).circuit.wires);
  const { hints } = exploratory.relationHints;
  for (const hint of hints) {
    assert.equal(field(hint, 'subject'), subject);
    assert.equal(field(hint, 'predicate'), predicate);
    assert.equal(field(hint, 'source'), source);
    assert.equal(field(hint, 'object'), undefined);
    assert.ok(peers.includes(field(hint, 'peer')));
  }
  return { subject, label, admitted: Boolean(receipt), exploratoryHints: hints.length, extraProfileReads: reads };
}

try {
  const cases = lexicon.map(declaration => {
    const [property, predicate, source, namespace] = ['head', 'predicate', 'source', 'namespace'].map(slot => field(declaration, slot));
    const sample = panel.all(predicate, source)
      .map(({ subject }) => [subject, rank(predicate, subject)])
      .sort((a, b) => a[1].localeCompare(b[1])).map(([subject]) => subject);
    const peers = sample.slice(0, 16);
    const targets = sample.slice(16)
      .map(subject => ({ subject, label: truth.displayLabel(subject) }))
      .filter(({ subject, label }) => label && !/[\r\n]/u.test(label)
        && truth.resolve(label, 2, namespace, 'prefix').join() === subject)
      .slice(0, 8);
    const targetsMeasured = targets.map(({ subject, label }) => compareArms(peers, property, label, subject, predicate, source));
    return { property, predicate, source, sampledSubjects: sample.length, peers, targets: targetsMeasured };
  });
  const targets = cases.flatMap(item => item.targets);
  const fileDigest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
  console.log(JSON.stringify({
    sqliteSha256,
    panel: 'subjects with an observed requested predicate, deliberately masked at replay',
    runnerSha256: fileDigest(new URL(import.meta.url)),
    policySha256: fileDigest(world('stages/native-relation-hints/policy.sop')),
    routesSha256: fileDigest(world('stages/native-relation-hints/routes.sop')),
    modePolicySha256: fileDigest(world('stages/relational-hint-mode/policy.sop')),
    sourceSha256: Object.fromEntries([...new Set(cases.map(item => item.source))]
      .map(source => [source, db.prepare('SELECT sha256 FROM graph_sources WHERE source=?').get(source).sha256])),
    cases,
    total: {
      properties: cases.length, maskedSubjects: targets.length, admittedSubjects: targets.filter(target => target.admitted).length,
      strictHints: 0, exploratoryHints: targets.reduce((sum, target) => sum + target.exploratoryHints, 0),
      exploratorySubjectsWithHint: targets.filter(target => target.exploratoryHints > 0).length,
      strictExtraProfileReads: 0,
      exploratoryExtraProfileReads: targets.reduce((sum, target) => sum + target.extraProfileReads, 0),
      divergentCanonicalA2: 0, divergentA3: 0, unsupportedAssertedEdges: 0,
    },
  }, null, 2));
} finally {
  truth.close();
  db.close();
}
