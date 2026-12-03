import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createReadStream, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { createNativeSemanticSession } from '../../../semantics/src/native-session.mjs';
import { openConversationHistory } from '../../../memory/src/history.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { preserveSemanticGoals } from '../../src/index.mjs';

const pack = new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);
const lexicon = parseSop(readFileSync(new URL('../../../../knowledge/stages/relation-evidence/lexicon.sop', import.meta.url), 'utf8'));
const db = new DatabaseSync(pack, { readOnly: true });
const store = openKnowledgeStore({ path: pack });
const directory = mkdtempSync(join(tmpdir(), 'olivaw-goal-continuity-'));
const path = join(directory, 'history.sqlite');
const [windowPolicy] = parseSop(readFileSync(new URL('../../../../knowledge/preferences/defaults/native-graph-budget.sop', import.meta.url), 'utf8'));
const edgeBudget = Number(field(windowPolicy, 'edges'));
const { makeWire } = new Circuit();
const evidenceSlots = ['relation_scope', 'relation_assessment', 'relation_request', 'relation_receipt', 'relation_evidence'];
const labels = db.prepare(`
  SELECT DISTINCT e.s AS term, sn.uri || subj.tail AS iri, preferred.display AS label
  FROM namespace pn JOIN term p ON p.ns=pn.id JOIN edge e ON e.p=p.id
  JOIN graph_sources g ON e.src=g.id JOIN term subj ON subj.id=e.s
  JOIN namespace sn ON sn.id=subj.ns JOIN preferred_label preferred ON preferred.term=e.s
  JOIN alias a ON a.term=e.s AND a.label=lower(preferred.display)
  WHERE pn.uri || p.tail=? AND sn.uri=? AND g.source=?
    AND NOT EXISTS (SELECT 1 FROM alias b JOIN term tb ON tb.id=b.term
                    WHERE b.label=a.label AND b.term!=a.term AND tb.ns=subj.ns)
  ORDER BY e.s LIMIT 2`);
const objects = db.prepare(`
  SELECT DISTINCT n.uri || obj.tail AS iri FROM edge e
  JOIN term obj ON obj.id=e.o JOIN namespace n ON n.id=obj.ns
  JOIN term p ON p.id=e.p JOIN namespace pn ON pn.id=p.ns
  JOIN graph_sources g ON g.id=e.src WHERE e.s=? AND pn.uri || p.tail=? AND g.source=?`);

function prior(label) {
  return [makeWire('topic', 'syntax.nominal', { head: label }, { head: 'string' }),
    ...parseSop('@mention syntax.clause form=declarative subject=$topic verb="appeared"')];
}
function request(head) {
  return [makeWire('property', 'syntax.nominal', { head }, { head: 'string' }), ...parseSop(`
    @owner syntax.nominal head="it"
    @q syntax.nominal head="What"
    @lookup syntax.clause form=interrogative verb="is" subject=$property complement=$q
    @edge syntax.relation from=$property to=$owner marker="of"
    @independent syntax.clause form=imperative verb="pause"
  `)];
}

function run(caseId, lexeme, subjects) {
  const sessionId = 'panel-' + caseId;
  let history = openConversationHistory({ storage: 'sqlite', path });
  const open = () => createNativeSemanticSession({ history, sessionId, knowledgeStore: store });
  try {
    for (const [i, { label }] of subjects.entries()) {
      open().turn({ position: i + 1, speaker: i % 2 ? 'user' : 'assistant', syntax: prior(label) });
    }
    history.close();
    history = openConversationHistory({ storage: 'sqlite', path });
    const turn = open().turn({ position: subjects.length + 1, speaker: 'user', syntax: request(field(lexeme, 'head')) });
    const plan = preserveSemanticGoals(turn.circuit);
    assert.equal(plan.obligations.length, 2);
    const forClause = clause => plan.obligations.find(w => field(w, 'clause') === clause);
    const goal = forClause('lookup');
    const independent = forClause('independent');
    assert.ok(goal && independent);
    for (const slot of evidenceSlots) assert.deepEqual(attrValues(independent, slot), []);
    const assessments = attrValues(goal, 'relation_assessment').map(id => plan.circuit.get(id));
    assert.equal(assessments.length, 1);
    const actualStatus = field(assessments[0], 'status');
    const expected = new Set();
    let eligible = 0;
    let overBudget = 0;
    for (const { term, iri } of subjects) {
      const hits = objects.all(term, field(lexeme, 'predicate'), field(lexeme, 'source'));
      assert.ok(hits.length);
      if (hits.length > edgeBudget) {
        overBudget++;
      } else {
        eligible++;
        for (const row of hits) expected.add(JSON.stringify([iri, row.iri]));
      }
    }
    assert.equal(actualStatus, ['open', 'supported', 'tied'][eligible], caseId);
    const receipts = attrValues(goal, 'relation_receipt').map(id => plan.circuit.get(id));
    assert.equal(receipts.filter(w => field(w, 'status') === 'budget_exceeded').length, overBudget, caseId);
    const observed = new Set();
    for (const ref of attrValues(goal, 'relation_evidence')) {
      const proof = plan.circuit.get(ref);
      const edge = plan.circuit.get(field(proof, 'edge'));
      assert.equal(edge.type, 'kb.edge');
      assert.equal(field(edge, 'source'), field(lexeme, 'source'));
      assert.equal(field(edge, 'predicate'), field(lexeme, 'predicate'));
      observed.add(JSON.stringify([field(edge, 'subject'), field(edge, 'object')]));
    }
    assert.deepEqual(observed, expected, caseId);
    assert.equal(field(goal, 'disposition'), 'open');
    return { remembered: subjects.length, status: actualStatus, overBudget, verifiedEdges: observed.size };
  } finally { history.close(); }
}

try {
  const results = [];
  for (const lexeme of lexicon) {
    const property = field(lexeme, 'head');
    const subjects = labels.all(field(lexeme, 'predicate'), field(lexeme, 'namespace'), field(lexeme, 'source'));
    const arms = [[]];
    if (subjects.length) arms.push([subjects[0]]);
    if (subjects.length === 2) arms.push([subjects[1]], subjects, [...subjects].reverse());
    results.push({ property, labels: subjects.map(s => s.label), arms: arms.map((arm, i) => run(lexeme.id + i, lexeme, arm)) });
  }
  const arms = results.flatMap(row => row.arms);
  const statuses = { open: 0, supported: 0, tied: 0 };
  for (const arm of arms) statuses[arm.status]++;
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(pack)) hash.update(chunk);
  console.log(JSON.stringify({ packSha256: hash.digest('hex'), edgeBudget, cases: arms.length, statuses, results }, null, 2));
} finally { db.close(); store.close(); rmSync(directory, { recursive: true, force: true }); }
