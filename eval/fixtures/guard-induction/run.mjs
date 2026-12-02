import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { preflightGraphRules } from '../../../src/core/graph-rule-preflight.mjs';
import { parseGraphRules, runGraphProgram } from '../../../src/core/graph-rules.mjs';
import { SchemaValidator } from '../../../src/core/schema-validator.mjs';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';

const validator = new SchemaValidator();
validator.loadSchemaText(readFileSync(new URL('../../../knowledge/schema/execution/rule.sop', import.meta.url), 'utf8'));
validator.loadSchemaText([
  '@request core.type of=fixture.request closed=true',
  '@request.form core.slot of=fixture.request key=form kind=string',
  '@request.copies core.slot of=fixture.request key=copies kind=integer',
  '@accepted core.type of=fixture.accepted closed=true',
  '@accepted.source core.slot of=fixture.accepted key=source kind=ref type=fixture.request required=true',
].join('\n'));

const stage = {
  name: 'offline_guard_induction',
  inputTypes: new Set(['fixture.request', 'graph.value_class']),
  internalTypes: new Set(),
  outputTypes: new Set(['fixture.accepted']),
};
const domains = parseSop(readFileSync(new URL('./domains.sop', import.meta.url), 'utf8'));

// Train on endpoint examples and negative controls along both dimensions.
const train = [
  ['known-lower', 'brief', 1, true],
  ['known-upper', 'brief', 3, true],
  ['second-member', 'synopsis', 1, true],
  ['wrong-form', 'heading', 1, false],
  ['below', 'brief', 0, false],
  ['above', 'synopsis', 4, false],
];
const probe = ['disambiguating-probe', 'article', 1, true];
const heldOut = [
  ['unseen-interior', 'BRIEF', 2, true],
  ['unseen-enum-and-interior', 'article', 2, true],
  ['unseen-combination', 'synopsis', 3, true],
  ['unseen-form-correct-count', 'brochure', 2, false],
  ['unseen-enum-wrong-count', 'article', 4, false],
  ['wrong-form-interior', 'heading', 2, false],
  ['below-unseen', 'brief', -1, false],
  ['missing-form', null, 2, false],
  ['missing-count', 'brief', null, false],
];

function rowWire([id, form, copies]) {
  return '@' + id + ' fixture.request'
    + (form === null ? '' : ' form=' + JSON.stringify(form))
    + (copies === null ? '' : ' copies=' + copies);
}

const output = 'fixture.accepted ref.source=?source';
function guard(id, { conditions = [], fields = [] }) {
  const selectors = [...conditions, ['fixture.request', 'id=?source', ...fields].join(' ')];
  return '@' + id + ' graph.rule ' + selectors.map((selector) => 'when=' + JSON.stringify(selector)).join(' ')
    + ' emit=' + JSON.stringify(output);
}

function hypotheses(observations) {
  const positives = observations.filter((row) => row[3]);
  const counts = positives.map((row) => row[2]);
  const interval = 'range.copies=' + JSON.stringify(Math.min(...counts) + ' ' + Math.max(...counts));
  const literal = (form, count) => ['form=' + JSON.stringify(form), 'copies=' + count];
  const proposals = [
    {
      name: 'exact',
      constraints: positives.length * 2,
      sop: positives.map(([, form, count], i) => guard('exact.' + i, { fields: literal(form, count) })).join('\n'),
    },
    { name: 'interval-only', constraints: 1, sop: guard('interval', { fields: [interval] }) },
  ];
  for (const { id } of domains) {
    const join = 'graph.value_class id=' + id + ' all.member=?forms';
    const membership = 'inside.fold.form=?forms';
    proposals.push(
      { name: id + ':set-only', constraints: 1, sop: guard('set', { conditions: [join], fields: [membership] }) },
      { name: id + ':set-and-interval', constraints: 2,
        sop: guard('combined', { conditions: [join], fields: [membership, interval] }) },
    );
  }
  return proposals.map((proposal) => {
    const rules = parseGraphRules(proposal.sop);
    preflightGraphRules(rules, stage, { schemaValidator: validator });
    return { ...proposal, rules };
  });
}

function predictions(candidate, data) {
  const facts = [...domains, ...parseSop(data.map(rowWire).join('\n'))];
  assert.equal(validator.validate(facts, { strictUnknownTypes: true }).ok, true);
  const { wires } = runGraphProgram(facts, candidate.rules);
  const outputs = wires.filter(({ type }) => type === 'fixture.accepted');
  assert.equal(validator.validate(outputs, { strictUnknownTypes: true, referenceWires: facts }).ok, true);
  const accepted = new Set(outputs.map((wire) => attrFirst(wire, 'source')));
  return data.map(([id]) => accepted.has(id));
}

function evaluate(answers, data) {
  const correct = answers.filter((answer, i) => answer === data[i][3]).length;
  return { correct, total: data.length, abstained: answers.filter((answer) => answer === null).length,
    falsePositives: data.filter((row, i) => !row[3] && answers[i] === true).map(([id]) => id) };
}

function induce(training) {
  const candidates = hypotheses(training);
  const fits = candidates.filter((c) => evaluate(predictions(c, training), training).correct === training.length);
  const size = Math.min(...fits.map(({ constraints }) => constraints));
  return { candidates, tied: fits.filter(({ constraints }) => constraints === size) };
}

function consensus(tied, data) {
  assert.ok(tied.length, 'No consistent candidate');
  const answers = tied.map((candidate) => predictions(candidate, data));
  return data.map((_, i) => answers.every((votes) => votes[i] === answers[0][i]) ? answers[0][i] : null);
}

const before = induce(train);
const after = induce([...train, probe]);
const initial = consensus(before.tied, heldOut);
const resolved = consensus(after.tied, heldOut);
const exact = before.candidates.find(({ name }) => name === 'exact');

assert.deepEqual(before.tied.map(({ name }) => name), ['formats.standard:set-and-interval', 'formats.extended:set-and-interval']);
assert.deepEqual(after.tied.map(({ name }) => name), ['formats.extended:set-and-interval']);
assert.deepEqual(consensus(before.tied, [probe]), [null]);
assert.equal(initial[1], null);
assert.equal(evaluate(resolved, heldOut).correct, heldOut.length);

console.log(JSON.stringify({
  candidateScores: before.candidates.map((c) => ({ name: c.name,
    train: evaluate(predictions(c, train), train), heldOut: evaluate(predictions(c, heldOut), heldOut) })),
  beforeProbe: { tied: before.tied.map(({ name }) => name), heldOut: evaluate(initial, heldOut) },
  afterProbe: { selected: after.tied.map(({ name }) => name), heldOut: evaluate(resolved, heldOut), sop: after.tied[0].sop },
  memorization: { heldOut: evaluate(predictions(exact, heldOut), heldOut), constraints: exact.constraints },
}, null, 2));
