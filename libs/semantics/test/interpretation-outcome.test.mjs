import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { projectCommandCandidates } from '../src/command-candidate.mjs';
import { projectCommandRoles } from '../src/command-roles.mjs';
import { projectInterpretationOutcome } from '../src/interpretation-outcome.mjs';
import { projectQuestionGoals } from '../src/question-goals.mjs';

const type = 'sem.interpretation_outcome';

function savedReader(t) {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  const conversation = runtime.createConversation(t.name);
  t.after(() => runtime.close());
  return (text, sop = '') => conversation.turn({
    text,
    parse: { sop, status: sop ? 'parsed' : 'no_parse', candidateCount: Number(Boolean(sop)) },
  }).semantics.wires;
}

function checkOutcome(input, status, clauses, goals = []) {
  const pristine = structuredClone(input);
  const result = projectInterpretationOutcome(input);
  assert.deepEqual(input, pristine);
  assert.deepEqual(result.wires.slice(0, -1), input);
  assert.equal(result.wires.length, input.length + 1);
  const [outcome] = result.byType(type);
  assert.equal(result.byType(type).length, 1);
  assert.equal(attrFirst(outcome, 'turn'), 'turn.input');
  assert.equal(attrFirst(outcome, 'status'), status);
  assert.deepEqual(attrValues(outcome, 'clause').sort(), clauses.slice().sort());
  assert.deepEqual(attrValues(outcome, 'goal').sort(), goals.slice().sort());
  assert.deepEqual(attrValues(outcome, 'syntax').sort(),
    input.filter(wire => wire.type.startsWith('syntax.')).map(wire => wire.id).sort());
  assert.deepEqual(projectInterpretationOutcome(result).wires, result.wires);
}

test('distinguishes missing syntax from unlicensed saved clauses after a previous turn', t => {
  const read = savedReader(t);
  const missing = read('Inspect the scanner.');
  checkOutcome(missing, 'missing_syntax', []);
  const nominalOnly = read('Scanner.', '@name syntax.nominal head="Scanner"');
  checkOutcome(nominalOnly, 'no_licensed_goal', []);
  const statement = read('The scanner is ready. It passed inspection.', [
    '@first syntax.clause form=declarative verb="is" subject=$scanner complement=$quality',
    '@scanner syntax.nominal head="scanner" dependent="The"',
    '@quality syntax.nominal head="ready"',
    '@second syntax.clause form=declarative verb="passed" subject=$it complement=$inspection',
    '@it syntax.nominal head="It"',
    '@inspection syntax.nominal head="inspection"',
  ].join('\n'));
  checkOutcome(statement, 'no_licensed_goal', ['first', 'second']);
});

test('links existing command and question hypotheses without adding a plan or answer', t => {
  const read = savedReader(t);
  for (const [text, sop] of [
    ['Translate the report.', '@clause syntax.clause form=imperative verb="Translate" complement=$report\n@report syntax.nominal head="report" dependent="the"'],
    ['Who called?', '@clause syntax.clause form=interrogative verb="called" subject=$person\n@person syntax.nominal head="Who"'],
  ]) {
    const input = read(text, sop);
    const finished = projectQuestionGoals(projectCommandRoles(projectCommandCandidates(input)));
    const goals = finished.byType('sem.request_goal');
    assert.equal(goals.length, 1);
    checkOutcome(finished.wires, 'goal_hypotheses', ['clause'], goals.map(goal => goal.id));

    const stale = structuredClone(finished.wires);
    stale.find(wire => wire.type === 'sem.request_goal').attrs.clause = ['$other'];
    stale.push(...parseSop('@other syntax.clause form=fragment'));
    assert.throws(() => projectInterpretationOutcome(stale), /agree on the current turn and clause/u);
    const unanchored = structuredClone(finished.wires);
    const candidate = finished.get(attrFirst(goals[0], 'candidate'));
    const verb = unanchored.find(wire => wire.id === attrFirst(candidate, 'verb_span'));
    verb.attrs.text = ['"wrong"'];
    assert.throws(() => projectInterpretationOutcome(unanchored), /exact current verb span/u);
  }
});

test('rejects malformed turn identity, source syntax and caller-supplied outcomes', () => {
  const current = '@turn.input turn.input text="Hello."\n';
  for (const [text, error] of [
    ['', /one current turn/u],
    [current + current, /unique addresses/u],
    [current + '@another turn.input text="Hello."', /one current turn/u],
    ['@turn.input turn.input', /current source text/u],
    [current + '@head syntax.nominal', /open-key|missing-present/u],
    [current + '@bad syntax.clause form=declarative subject=$missing', /dangling-ref/u],
    [current + '@invented sem.interpretation_outcome turn=$turn.input status=goal_hypotheses', /conflicting/u],
  ]) {
    assert.throws(() => projectInterpretationOutcome(parseSop(text)), error);
  }
});
