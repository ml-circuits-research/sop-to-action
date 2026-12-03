import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { interpretSemanticGoals } from '../../src/index.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { officialNativeCases } from '../native-event-frames/source.mjs';

const own = path => new URL(path, import.meta.url);
const read = path => parseSop(readFileSync(own(path), 'utf8'));
const rules = loadGraphRules(own('rules.sop'));
const catalog = read('catalog.sop');
const lexicon = read('../../../../knowledge/stages/information-demands/catalog.sop');
const candidateType = 'audit.polar_modal_hypothesis';
const question = `
@q syntax.clause form=interrogative auxiliary="Did" verb="leave" subject=$subject complement=$object
@subject syntax.nominal head="Liora"
@object syntax.nominal head="North Station"
`;
const project = (source, policy = catalog) => {
  const a2 = interpretSemanticGoals(parseSop(source));
  return runGraphProgram([...a2.circuit.wires, ...policy, ...lexicon.filter(wire => !a2.circuit.get(wire.id))], rules)
    .firings.flatMap(firing => firing.produced);
};
const hypotheses = wires => wires.filter(wire => wire.type === candidateType);

test('a finite auxiliary, owned nominal ports and lexical predicate give a defeasible candidate', () => {
  const [wire, ...others] = hypotheses(project(question.replace('verb="leave"', 'verb="leave" negation="not"')));
  assert.deepEqual(others, []);
  assert.equal(field(wire, 'clause'), 'q');
  assert.equal(field(wire, 'subject'), 'subject');
  assert.deepEqual(attrValues(wire, 'complement'), ['object']);
  assert.equal(field(wire, 'auxiliary'), 'Did');
  assert.equal(field(wire, 'negation'), 'not');
  assert.equal(field(wire, 'status'), 'defeasible');
  assert.equal(field(wire, 'truth'), undefined);
});

test('an addressee modal carries both illocution alternatives without choosing a request', () => {
  const wires = project(question.replace('auxiliary="Did"', 'auxiliary="Could"').replace('head="Liora"', 'head="You"'));
  const [hypothesis] = hypotheses(wires);
  assert.equal(field(hypothesis, 'status'), 'defeasible');
  const related = wires.filter(wire => field(wire, 'hypothesis') === hypothesis.id);
  assert.deepEqual(new Set(related.map(wire => field(wire, 'kind'))), new Set(['modal_force_open', 'possible_indirect_request']));
});

test('an unseen auxiliary is licensed only by the matching SOP declaration', () => {
  const source = question.replace('auxiliary="Did"', 'auxiliary="Mey"');
  assert.deepEqual(hypotheses(project(source)), []);
  const added = parseSop('@custom audit.auxiliary_family family=modal word="mey"');
  const [wire] = hypotheses(project(source, [...catalog, ...added]));
  assert.equal(field(wire, 'family'), 'custom');
  assert.equal(field(wire, 'auxiliary'), 'Mey');
});

test('a missing auxiliary, an open operator, shared role, and chained auxiliary each stay open', () => {
  for (const source of [
    question.replace('auxiliary="Did"', ''),
    question.replace('verb="leave"', 'verb="leave" modifier="When"'),
    question.replace('head="North Station"', 'head="Who"'),
    question + '\n@different syntax.clause form=declarative verb="sang" subject=$subject',
    question.replace('auxiliary="Did"', 'auxiliary="Could" auxiliary="have"'),
    question + '\n@ambiguous syntax.relation from=$q to=$object marker="for" attachment=ambiguous',
  ]) assert.deepEqual(hypotheses(project(source)), []);
});

test('frozen A1 witnesses retain the contrast between a clause-local candidate and modal pragmatics', () => {
  const { conversations } = loadNativeDialogues();
  const at = (key, position) => conversations.find(row => row.key === key).rows[position - 1].parse.sop;
  const baseline = project(at('fixed/memory-preferences', 3));
  const positive = hypotheses(baseline).find(wire => field(wire, 'clause') === 'x0');
  assert.equal(field(positive, 'family'), 'audit.do_support');
  assert.equal(field(positive, 'status'), 'defeasible');
  const modal = project(at('fixed/introduction-story-and-math', 5));
  const ambiguous = hypotheses(modal).find(wire => field(wire, 'clause') === 'x7');
  assert.deepEqual(new Set(modal.filter(wire => field(wire, 'hypothesis') === ambiguous.id).map(wire => field(wire, 'kind'))),
    new Set(['modal_force_open', 'possible_indirect_request']));
});

test('a frozen nonlinguistic auxiliary marker does not supply a polar demand', () => {
  const { fixtures } = officialNativeCases();
  const entry = fixtures.find(({ pool, item }) => pool === 'mtbench' && item.id === '105'
    && item.current.syntax.some(wire => wire.id === 'x72' && field(wire, 'auxiliary') === '*'));
  assert.ok(entry);
  const native = entry.item.current.syntax;
  const a2 = interpretSemanticGoals(native);
  const t = a2.roots.find(wire => field(wire, 'clause') === 'x72');
  assert.ok(t);
  const outcomes = runGraphProgram([...a2.circuit.wires, ...catalog, ...lexicon.filter(wire => !a2.circuit.get(wire.id))], rules)
    .firings.flatMap(firing => firing.produced);
  assert.ok(!hypotheses(outcomes).some(wire => field(wire, 'goal') === t.id));
  assert.ok(outcomes.some(wire => field(wire, 'goal') === t.id && field(wire, 'reason') === 'auxiliary_not_declared'));
});
