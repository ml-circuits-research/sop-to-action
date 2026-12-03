import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createReadStream, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../../kernel/src/schema-validator.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../../planning/src/index.mjs';
import { projectNativeSemanticTurn } from '../../src/index.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { officialNativeCases } from '../native-event-frames/source.mjs';

const own = name => new URL(name, import.meta.url);
const knowledge = name => new URL('../../../../knowledge/' + name + '.sop', import.meta.url);
const read = url => parseSop(readFileSync(url, 'utf8'));
const classifier = own('../next-demand-audit/run.mjs');
const classification = spawnSync(process.execPath, [fileURLToPath(classifier), '--cases'], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
assert.equal(classification.status, 0, classification.stderr);
const targets = JSON.parse(classification.stdout).filter(row => row.primary === 'no_operator_with_auxiliary');
assert.equal(targets.length, 160);
const selected = Map.groupBy(targets, row => row.group + '/' + row.turn);
const key = row => [row.group, row.turn, row.goal, row.clause].join('/');
const pending = new Set(targets.map(key));
assert.equal(pending.size, targets.length);

const rulesFile = own('rules.sop');
const rules = loadGraphRules(rulesFile);
const transfer = loadGraphRules(own('transfer.sop'));
const catalog = read(own('catalog.sop'));
const lexicon = read(knowledge('stages/information-demands/catalog'));
const schema = new SchemaValidator([own('schema.sop')]);
assert.ok(schema.validate(catalog, { strictUnknownTypes: true }).ok);
const [windowWire] = read(knowledge('preferences/defaults/semantic-context-window'));
const window = Number(field(windowWire, 'frames'));
const sqlite = new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);
const sqliteHash = createHash('sha256');
for await (const chunk of createReadStream(sqlite)) sqliteHash.update(chunk);
const store = openKnowledgeStore({ path: sqlite });
const bump = (map, name) => { map[name] = (map[name] ?? 0) + 1; };
const count = () => ({
  targets: 0, hypotheses: 0, eligibleWithoutModalAlternative: 0, modalForceOpen: 0,
  possibleIndirectRequest: 0, negatedHypotheses: 0, blockedGoals: 0, blockers: {}, auxInventory: {},
  advisoryCarries: 0, a3Category: {}, a4Status: {}, a4PrimaryBlocker: {}, a4WithAnyStep: 0, rolesOnSelectedGoals: {},
});
const stats = { natural: count(), official: count() };
const examples = {};
const rows = [];
const { values } = parseArgs({ options: { cases: { type: 'boolean' } } });
const groundKinds = new Set(['audit.polar_modal_hypothesis', 'audit.illocution_alternative']);

function project(group, turn, syntax, position, speaker, prior) {
  const want = selected.get(group + '/' + turn);
  if (!want) return;
  const addresses = new Set(syntax.map(wire => wire.id));
  let id = 'audit.current';
  while (addresses.has(id)) id += '.next';
  const current = { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } };
  const a2 = projectNativeSemanticTurn([...syntax, current], { priorFrames: prior, knowledgeStore: store });
  const goals = new Set(a2.roots.map(goal => goal.id));
  const found = want.filter(row => goals.has(row.goal));
  if (!found.length) return;
  const a3 = preserveSemanticGoals(a2.circuit);
  const a4 = refinePlanningGoals(a3.circuit);
  const lookup = id => a2.circuit.get(id);
  const present = new Set(a2.circuit.wires.map(wire => wire.id));
  const seed = [...a2.circuit.wires, ...[...catalog, ...lexicon].filter(wire => !present.has(wire.id))];
  const audit = runGraphProgram(seed, rules, { addressScope: 'polar_modal_audit' }).firings.flatMap(firing => firing.produced);
  const validation = schema.validate(audit.filter(wire => groundKinds.has(wire.type)), {
    strictUnknownTypes: true, referenceWires: seed,
  });
  assert.ok(validation.ok, JSON.stringify(validation.violations));
  const byGoal = Map.groupBy(audit.filter(wire => wire.type === 'audit.polar_modal_hypothesis'), wire => field(wire, 'goal'));
  const alternatives = Map.groupBy(audit.filter(wire => wire.type === 'audit.illocution_alternative'), wire => field(wire, 'hypothesis'));
  const blockers = Map.groupBy(audit.filter(wire => wire.type === 'audit.polar_blocker'), wire => field(wire, 'goal'));
  const shadowWires = [...a3.circuit.wires, ...audit];
  const shadow = runGraphProgram(shadowWires, transfer).firings.flatMap(firing => firing.produced);
  const checked = schema.validate(shadow, { strictUnknownTypes: true, referenceWires: shadowWires });
  assert.ok(checked.ok, JSON.stringify(checked.violations));
  const carries = new Map(shadow.map(wire => [field(wire, 'hypothesis'), wire]));
  const totals = stats[group];
  for (const row of found) {
    assert.ok(pending.delete(key(row)), 'Duplicate audited goal');
    const goal = lookup(row.goal);
    const clause = lookup(row.clause);
    assert.equal(field(goal, 'clause'), clause.id);
    assert.ok(!a2.informationDemands.some(wire => field(wire, 'goal') === goal.id));
    const hypotheses = byGoal.get(row.goal) ?? [];
    const blocked = blockers.get(row.goal) ?? [];
    const obligation = a3.obligations.find(wire => field(wire, 'goal') === goal.id);
    const refinement = a4.refinements.find(wire => field(wire, 'obligation') === obligation.id);
    const cues = hypotheses.flatMap(wire => alternatives.get(wire.id) ?? []);
    const types = new Set(cues.map(wire => field(wire, 'kind')));
    totals.targets++;
    totals.hypotheses += hypotheses.length;
    totals.blockedGoals += Number(blocked.length > 0);
    totals.eligibleWithoutModalAlternative += Number(hypotheses.length > 0 && !types.size);
    totals.modalForceOpen += Number(types.has('modal_force_open'));
    totals.possibleIndirectRequest += Number(types.has('possible_indirect_request'));
    totals.negatedHypotheses += Number(hypotheses.some(wire => attrValues(wire, 'negation').length));
    totals.advisoryCarries += hypotheses.filter(wire => carries.has(wire.id)).length;
    totals.a4WithAnyStep += Number(!!field(refinement, 'step'));
    const roles = a2.circuit.byType('sem.goal_role_alternative').filter(wire => field(wire, 'goal') === goal.id);
    for (const role of roles) bump(totals.rolesOnSelectedGoals, field(role, 'activation'));
    bump(totals.auxInventory, attrValues(clause, 'auxiliary').map(value => value.toLowerCase()).join('/'));
    bump(totals.a3Category, field(obligation, 'refinement'));
    bump(totals.a4Status, field(refinement, 'status'));
    bump(totals.a4PrimaryBlocker, field(refinement, 'reason') ?? '(none)');
    for (const reason of new Set(blocked.map(wire => field(wire, 'reason')))) bump(totals.blockers, reason);
    const trace = { group, turn, goal: goal.id, clause: clause.id,
      candidates: hypotheses.map(wire => ({ id: wire.id, subject: field(wire, 'subject'),
        complement: attrValues(wire, 'complement'), auxiliary: field(wire, 'auxiliary'), family: field(wire, 'family'),
        status: field(wire, 'status'), negation: attrValues(wire, 'negation'), alternatives: (alternatives.get(wire.id) ?? []).map(item => field(item, 'kind')) })),
      blockers: blocked.map(wire => ({ reason: field(wire, 'reason'), witness: field(wire, 'witness') })),
      obligation: obligation.id, refinement: refinement.id, refinementStatus: field(refinement, 'status'),
    };
    rows.push(trace);
    for (const className of [...types, ...new Set(trace.blockers.map(blocker => blocker.reason)),
      ...(hypotheses.length && !types.size ? ['non_modal_hypothesis'] : []),
      ...(types.has('modal_force_open') && !types.has('possible_indirect_request') ? ['modal_without_addressee'] : [])]) {
      const examplesOfClass = examples[className] ??= [];
      if (examplesOfClass.length < 2) examplesOfClass.push(trace);
    }
  }
}

const { conversations, provenance: natural } = loadNativeDialogues();
const { fixtures, source: official } = officialNativeCases();
try {
  for (const { key, rows } of conversations) {
    const earlier = [];
    for (const [index, { parse }] of rows.entries()) {
      const position = index + 1;
      const syntax = parseSop(parse.sop ?? '');
      project('natural', key + '/' + position, syntax, position, 'user', earlier.slice(-window));
      earlier.push({ id: key + '/prior.' + position, position, speaker: 'user', syntax });
    }
  }
  for (const { pool, item } of fixtures) {
    const { syntax, position, speaker } = item.current;
    project('official', pool + '/' + item.id, syntax, position, speaker, item.prior.slice(-window)
      .map(frame => ({ ...frame, id: pool + '/' + item.id + '/prior.' + frame.position })));
  }
} finally {
  store.close();
}
assert.deepEqual([...pending], []);
const sha = url => createHash('sha256').update(readFileSync(url)).digest('hex');
console.log(JSON.stringify(values.cases ? rows : {
  source: { natural, official, contextFrames: window, selected: targets.length,
    auditedTargetSha256: createHash('sha256').update(JSON.stringify(targets)).digest('hex'),
    sqliteSha256: sqliteHash.digest('hex'), catalogSha256: sha(own('catalog.sop')), ruleSha256: sha(rulesFile),
    transferSha256: sha(own('transfer.sop')), auditSchemaSha256: sha(own('schema.sop')) }, stats, examples,
}, null, 2));
