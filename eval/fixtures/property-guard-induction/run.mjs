import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { preflightGraphRules } from '../../../src/core/graph-rule-preflight.mjs';
import { parseGraphRules, runGraphProgram } from '../../../src/core/graph-rules.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { openKnowledgeStore } from '../../../src/knowledge-pack/store.mjs';
import { readGraphPath } from '../../../src/runtime/graph-path.mjs';

const casesText = readFileSync(new URL('./cases.json', import.meta.url), 'utf8');
const { development, heldOut, historicalControl } = JSON.parse(casesText);
const allCases = [...development, ...heldOut, ...historicalControl];
assert.equal(new Set(allCases.map(([noun]) => noun)).size, allCases.length);

const policyText = readFileSync(new URL('../../../knowledge/preferences/defaults/graph-path.sop', import.meta.url), 'utf8');
const [policy, ...steps] = parseSop(policyText);
assert.deepEqual(attrValues(policy, 'step'), steps.map(({ id }) => id));
const predicates = steps.map((step) => attrFirst(step, 'predicate'));
const terminalPredicate = predicates.at(-1);
// A dedicated final predicate identifies terminal evidence without walking the
// graph a second time. This experiment does not handle a reused final predicate.
assert.equal(predicates.filter((predicate) => predicate === terminalPredicate).length, 1);
const database = process.argv[2] ?? fileURLToPath(new URL('../../../knowledge/data/browser.sqlite', import.meta.url));
const store = openKnowledgeStore({ path: database });
assert.equal(store.graphAvailable, true, 'Use the portable SQLite pack with WordNet graph support');

function observe([noun, label]) {
  const [probe] = parseSop('@probe ground.path_probe request=$goal label=' + JSON.stringify(noun)
    + ' policy=$' + policy.id + [policy, ...steps].map(({ id }) => ' input=$' + id).join(''));
  const { add: [result], publish } = readGraphPath(store, [policy, ...steps], probe);
  const status = attrFirst(result, 'status');
  const edges = new Map(publish.map((wire) => [wire.id, wire]));
  const witnessed = attrValues(result, 'evidence').map((id) => edges.get(id));
  assert.ok(witnessed.every(Boolean), 'Missing published evidence');
  const observedTerminals = [...new Set(witnessed
    .filter((edge) => attrFirst(edge, 'predicate') === terminalPredicate)
    .map((edge) => attrFirst(edge, 'object')))].sort();
  // A nonunique root reports ambiguity too, but has no complete terminal proof.
  const complete = status === 'path_found' || (status === 'path_ambiguous' && observedTerminals.length > 1);
  const terminals = complete ? observedTerminals : [];
  if (status === 'path_found') assert.deepEqual(terminals, [attrFirst(result, 'terminal')]);
  return { noun, label, status, complete, terminals, proof: [probe, result, ...publish] };
}

function hypotheses(rows) {
  const exact = new Set(rows.filter(({ label }) => label).map(({ noun }) => noun));
  const observedClasses = [...new Set(rows.flatMap(({ terminals }) => terminals))].sort();
  return [
    { kind: 'exact', detail: [...exact].sort(), cost: exact.size, match: ({ noun }) => exact.has(noun) },
    ...observedClasses.flatMap((terminal) => [
      { kind: 'any', detail: terminal, cost: 1,
        match: (row) => row.complete && row.terminals.includes(terminal) },
      { kind: 'every', detail: terminal, cost: 1,
        match: (row) => row.complete && row.terminals.length > 0 && row.terminals.every((value) => value === terminal) },
    ]),
  ];
}

function evaluate(predictions, rows) {
  return {
    correct: rows.filter(({ label }, i) => predictions[i] === label).length, total: rows.length,
    falsePositive: rows.filter(({ label }, i) => !label && predictions[i] === true).map(({ noun }) => noun),
    falseNegative: rows.filter(({ label }, i) => label && predictions[i] === false).map(({ noun }) => noun),
    abstained: rows.filter((_, i) => predictions[i] === null).map(({ noun }) => noun),
  };
}
const vote = (candidate, rows) => rows.map(candidate.match);
const summary = ({ kind, detail, cost }) => ({ kind, detail, cost });

const publicObservation = ({ proof, ...row }) => row;
const targetDomain = 'named_character';

function validateBindings(sop, rows, predictions) {
  const { validator, program: [{ stage }] } = compileWireProgram(null, 'plan_refinement');
  const rules = parseGraphRules(readFileSync(
    new URL('../../../knowledge/stages/plan-refinement/role-evidence.sop', import.meta.url), 'utf8'));
  preflightGraphRules(rules, stage, { schemaValidator: validator });
  const setting = parseSop(sop);
  assert.equal(validator.validate(setting, { strictUnknownTypes: true }).ok, true);

  function bind(row, name) {
    const article = /^[aeiou]/u.test(row.noun) ? 'an' : 'a';
    const label = article + ' ' + row.noun;
    const syntax = parseSop([
      '@clause syntax.clause form=imperative verb="Write" complement=$story',
      '@story syntax.nominal head="story"',
      '@topic syntax.nominal dependent=' + JSON.stringify(article) + ' head=' + JSON.stringify(row.noun),
      '@goal plan.artifact_goal artifact=story source=$clause object=$story topic_source=$topic topic='
        + JSON.stringify(label) + (name ? ' name_source=$name' : ''),
      ...(name ? ['@name syntax.nominal head=' + JSON.stringify(name)] : []),
    ].join('\n'));
    const input = [policy, ...steps, ...setting, ...syntax, ...row.proof];
    assert.deepEqual(validator.validate(input, { strictUnknownTypes: true }).violations, []);
    const { wires } = runGraphProgram(input, rules);
    const bindings = wires.filter(({ type }) => type === 'plan.actor_binding');
    assert.deepEqual(validator.validate(bindings, { strictUnknownTypes: true, referenceWires: input }).violations, []);
    assert.ok(bindings.length <= 1);
    if (!bindings.length) return null;
    const [binding] = bindings;
    assert.equal(attrFirst(binding, 'evidence_source'), row.proof[1].id);
    assert.equal(attrFirst(binding, 'goal'), 'goal');
    assert.equal(attrFirst(binding, 'domain'), targetDomain);
    assert.equal(attrFirst(binding, 'actor'), name ?? 'The ' + row.noun);
    assert.equal(attrFirst(binding, 'role'), name ? label : undefined);
    return { actor: attrFirst(binding, 'actor'), role: attrFirst(binding, 'role'), evidence: row.proof[1].id };
  }

  const observed = rows.map((row) => Boolean(bind(row)));
  assert.deepEqual(observed, predictions);
  const index = predictions.indexOf(true);
  const named = index < 0 ? null : bind(rows[index], 'Mara');
  if (index >= 0) assert.ok(named);
  return { matched: rows.length, named };
}

try {
  const trainRows = development.map(observe);
  const candidates = hypotheses(trainRows);
  const winners = candidates.filter((candidate) => evaluate(vote(candidate, trainRows), trainRows).correct === trainRows.length);
  const least = Math.min(...winners.map(({ cost }) => cost));
  const selected = winners.filter(({ cost }) => cost === least);
  // Holdout is queried only after candidate induction and ranking are complete.
  const testRows = heldOut.map(observe);
  const guesses = selected.map((candidate) => vote(candidate, testRows));
  const consensus = testRows.map((_, i) => guesses.length && guesses.every((vote) => vote[i] === guesses[0][i])
    ? guesses[0][i] : null);
  // The task supplies the destination domain and the production binder already
  // requires unanimity. Only the learned terminal key fills this declaration.
  const selectedSop = selected.length === 1 && selected[0].kind === 'every'
    ? '@learned.path_role ground.path_role policy=' + policy.id + ' terminal='
      + JSON.stringify(selected[0].detail) + ' domain=' + targetDomain
    : null;
  const productionBinding = selectedSop ? validateBindings(selectedSop, testRows, consensus) : null;
  console.log(JSON.stringify({
    caseDigest: createHash('sha256').update(casesText).digest('hex'),
    policyDigest: createHash('sha256').update(policyText).digest('hex'),
    database,
    candidates: candidates.map((candidate) => ({ ...summary(candidate),
      train: evaluate(vote(candidate, trainRows), trainRows), heldOut: evaluate(vote(candidate, testRows), testRows) })),
    selected: selected.map(summary),
    selectedSop,
    complexity: 'Number of stored label or class keys. The fixed policy, quantifier and destination domain are supplied priors.',
    productionBinding,
    consensus: evaluate(consensus, testRows),
    observations: { development: trainRows.map(publicObservation), heldOut: testRows.map(publicObservation),
      historicalControl: historicalControl.map(observe).map(publicObservation) },
  }, null, 2));
} finally { store.close(); }
