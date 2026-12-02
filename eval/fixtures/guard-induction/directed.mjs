import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { preflightGraphRules } from '../../../src/core/graph-rule-preflight.mjs';
import { parseGraphRules, runGraphProgram } from '../../../src/core/graph-rules.mjs';
import { SchemaValidator } from '../../../src/core/schema-validator.mjs';
import { parseSop } from '../../../src/core/sop.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { development, heldOut } from './directed-cases.mjs';

const snapshot = new URL('./directed-brainvss.json', import.meta.url);
const cases = [...development, ...heldOut];
assert.equal(new Set(cases.map(([id]) => id)).size, cases.length);
assert.equal(new Set(cases.map(([, text]) => text)).size, cases.length);
assert.ok(process.argv.length === 2 || (process.argv.length === 3 && process.argv[2] === '--record'),
  'Use directed.mjs with an optional --record argument');

if (process.argv[2] === '--record') {
  const reader = await createNluReader({ strategy: 'brainvss' });
  try {
    const rows = [];
    for (const [id, text] of cases) {
      const { status, sop } = await reader.parse(text);
      rows.push({ id, text, status, sop });
    }
    writeFileSync(snapshot, JSON.stringify({ reader: reader.name, rows }, null, 2) + '\n');
  } finally { await reader.close(); }
}

const { reader, rows } = JSON.parse(readFileSync(snapshot, 'utf8'));
assert.equal(reader, 'brainvss');
assert.deepEqual(rows.map(({ id, text }) => [id, text]), cases.map(([id, text]) => [id, text]));
const readings = new Map(rows.map(({ id, status, sop }) => [id, { status, facts: parseSop(sop ?? '') }]));
const domains = parseSop(readFileSync(new URL('./directed-domains.sop', import.meta.url), 'utf8'));

const validator = new SchemaValidator([
  fileURLToPath(new URL('../../../knowledge/schema/execution/rule.sop', import.meta.url)),
  fileURLToPath(new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url)),
]);
validator.loadSchemaText([
  '@result core.type of=fixture.directed closed=true',
  '@result.source core.slot of=fixture.directed key=source kind=ref type=syntax.clause required=true',
].join('\n'));
const stage = {
  name: 'offline_directed_induction',
  inputTypes: new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination', 'graph.value_class']),
  internalTypes: new Set(),
  outputTypes: new Set(['fixture.directed']),
};
for (const { facts } of readings.values()) {
  assert.deepEqual(validator.validate([...domains, ...facts], { strictUnknownTypes: true }).violations, []);
}

// The outer clause and its bound subject are fixed. The search toggles five
// selectors and never uses the main verb, complement, or entity strings.
const options = [
  ['interrogative', 'form=interrogative'],
  ['one-auxiliary', 'range.count.auxiliary="1 1"'],
  ['modal-membership', 'inside.fold.auxiliary=?modals'],
  ['no-negation', 'count.negation=0'],
  ['bare-you', null],
];
const candidates = Array.from({ length: 1 << options.length }, (_, mask) => {
  const enabled = options.filter((_, index) => Boolean(mask & (1 << index)));
  const names = enabled.map(([name]) => name);
  const fields = enabled.map(([, selector]) => selector).filter(Boolean);
  const conditions = [
    ...(names.includes('modal-membership') ? ['graph.value_class id=directed.modal all.member=?modals'] : []),
    ['syntax.clause id=?source count.verb=1 subject=?subject', ...fields].join(' '),
    ...(names.includes('bare-you') ? ['syntax.nominal id=?subject fold.head=you count.dependent=0'] : []),
  ];
  const sop = '@induce.directed graph.rule '
    + conditions.map((text) => 'when=' + JSON.stringify(text)).join(' ')
    + ' unless="syntax.clause different.id=?source" emit="fixture.directed ref.source=?source"';
  const rules = parseGraphRules(sop);
  preflightGraphRules(rules, stage, { schemaValidator: validator });
  return { names, sop, rules };
});

function classify({ rules }, [id]) {
  const { status, facts } = readings.get(id);
  if (status !== 'ok') return null;
  const input = [...domains, ...facts];
  const { wires } = runGraphProgram(input, rules);
  const supported = wires.filter(({ type }) => type === 'fixture.directed');
  assert.deepEqual(validator.validate(supported, { strictUnknownTypes: true, referenceWires: input }).violations, []);
  return supported.length > 0;
}

function count(rows, predict) {
  const results = rows.map(([id, text, expected]) => ({ id, text, expected, outcome: predict([id]) }));
  const select = (predicate) => results.filter(predicate).map(({ id }) => id);
  return {
    total: rows.length,
    labeledPositive: results.filter(({ expected }) => expected).length,
    supported: select(({ outcome }) => outcome === true),
    unsupported: select(({ outcome }) => outcome === false),
    noMatch: select(({ outcome }) => outcome === null),
    disagreements: select(({ outcome }) => outcome === 'disagreement'),
    falsePositive: select(({ expected, outcome }) => !expected && outcome === true),
    falseNegative: select(({ expected, outcome }) => expected && outcome === false),
  };
}

const trainResults = candidates.map((candidate) => ({
  ...candidate,
  readers: count(development, (row) => classify(candidate, row)),
}));
const consistent = trainResults.filter(({ readers }) => !readers.falsePositive.length && !readers.falseNegative.length);
const fewest = Math.min(...consistent.map(({ names }) => names.length));
const selected = consistent.filter(({ names }) => names.length === fewest);
assert.ok(selected.length, 'No consistent guard on the development rows with a reader graph');
const consensus = (row) => {
  const answers = selected.map((candidate) => classify(candidate, row));
  return answers.every((answer) => answer === answers[0]) ? answers[0] : 'disagreement';
};

console.log(JSON.stringify({
  reader,
  compared: candidates.length,
  consistent: consistent.length,
  minimum: fewest,
  selected: selected.map(({ names, sop }) => ({ names, sop })),
  development: count(development, consensus),
  heldOut: count(heldOut, consensus),
}, null, 2));
