import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { fixtureStore } from './factual-evidence.mjs';
import { validateCases } from './validate.mjs';

const { values } = parseArgs({ options: { record: { type: 'boolean' }, determiner: { type: 'boolean' }, names: { type: 'boolean' }, runtime: { type: 'string' } } });
if (values.determiner && values.names) throw new Error('Choose a single panel');
const name = values.determiner ? 'local-determiner' : values.names ? 'local-names' : 'local-order';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const manifest = readFileSync(new URL(name + '.json', import.meta.url), 'utf8');
const rows = JSON.parse(manifest);
const facts = JSON.parse(readFileSync(new URL('factual.json', import.meta.url), 'utf8')).facts;
const snapshot = fileURLToPath(new URL(name + '.brainvss.json', import.meta.url));
const selection = rows.map(({ id, turns }) => ({ id, turns }));
const binding = {
  pool: name === 'local-order' ? 'authored-local-reference-order' : 'authored-' + name, manifestDigest: digest(manifest), percent: 100,
  sampleSeed: name === 'local-order' ? 'local-reference-order-v1' : name + '-v1', nlu: 'brainvss-plus-controlled-order',
};
const roles = new Set(['subject', 'object', 'prepositional_object']);

function validateLocal() {
  validateCases(rows.map(({ candidates, ...row }) => ({
    ...row, expected: candidates.length > 1 ? 'ambiguous' : candidates.length ? 'bound' : 'unknown',
    targets: candidates.map(({ mention }) => ({ kind: 'text', mention })),
  })));
  for (const row of rows) {
    if (row.turns.length !== 1 || row.candidates.some(({ mention, role }) =>
      mention.turn !== 0 || mention.end > row.referring.start || !roles.has(role))) {
      throw new Error('Unexpected candidate scope ' + row.id);
    }
    if (row.syntax && !parseSop(row.syntax).every(wire => wire.type.startsWith('syntax.'))) {
      throw new Error('Non-syntax controlled fixture ' + row.id);
    }
  }
}

function audit(row, turn) {
  const { circuit } = turn;
  const linked = (wire, port) => circuit.get(attrFirst(wire, port));
  const isSource = (wire, expected) => {
    const origin = linked(wire, 'turn');
    return wire?.type === 'turn.lexical_span' && origin?.type === 'turn.input'
      && attrFirst(origin, 'text') === row.turns[expected.turn]
      && attrFirst(wire, 'text') === expected.text
      && Number(attrFirst(wire, 'start')) === expected.start && Number(attrFirst(wire, 'end')) === expected.end;
  };
  const output = circuit.byType('sem.reference_candidate').filter(wire => attrFirst(wire, 'origin') === 'prior_mention');
  const verified = output.map((candidate) => {
    const mention = linked(candidate, 'mention');
    const referringSpan = linked(candidate, 'span');
    const anchor = linked(candidate, 'evidence');
    const antecedent = linked(anchor, 'nominal');
    const antecedentSpan = linked(candidate, 'antecedent_span');
    const governor = linked(anchor, 'governor');
    const role = attrFirst(anchor, 'role');
    const roleBound = role === 'prepositional_object'
      ? governor?.type === 'syntax.relation' && attrFirst(governor, 'to') === antecedent?.id
      : governor?.type === 'syntax.clause' && attrValues(governor, role === 'subject' ? 'subject' : 'complement').includes(antecedent?.id);
    if (mention?.type !== 'sem.mention' || attrFirst(mention, 'span') !== referringSpan?.id
      || attrFirst(mention, 'nominal') !== attrFirst(referringSpan, 'source')
      || attrFirst(mention, 'token') !== row.referring.text || !isSource(referringSpan, row.referring)
      || anchor?.type !== 'sem.antecedent_anchor'
      || antecedent?.type !== 'syntax.nominal' || attrFirst(antecedentSpan, 'source') !== antecedent.id
      || attrFirst(antecedentSpan, 'field') !== 'head' || !roleBound
      || !(Number(attrFirst(antecedentSpan, 'end')) <= row.referring.start)) return -1;
    return row.candidates.findIndex(({ mention: expected, role: expectedRole, entity }) =>
      expectedRole === role && isSource(antecedentSpan, expected)
      && attrFirst(candidate, 'entity') === (entity ?? expected.text));
  });
  const matched = verified.filter(index => index >= 0);
  const references = circuit.byType('sem.reference').length;
  const actions = circuit.wires.filter(({ type }) => ['tool.lookup', 'tool.graph_lookup', 'tool.segment_extract', 'tool.edit_scan'].includes(type)).length;
  return {
    id: row.id, cohort: row.syntax ? 'controlled-graph-order' : 'reader-wording',
    nlu: turn.meta.nluStatus, status: turn.meta.status,
    expected: row.candidates.length, actual: output.length, verified: new Set(matched).size,
    exactCandidateSet: matched.length === output.length && output.length === row.candidates.length
      && new Set(matched).size === row.candidates.length,
    references, actions,
  };
}

validateLocal();
const runtime = resolve(values.runtime ?? root);
if (values.record) {
  const { createNluReader } = await import(pathToFileURL(resolve(runtime, 'src/nlu/reader.mjs')).href);
  const native = await createNluReader({ strategy: 'brainvss' });
  const controlled = new Map(rows.filter(row => row.syntax).map(row => [row.turns[0], row.syntax]));
  const reader = recordingSyntaxReader({
    name: native.name + '+controlled-order',
    parse: text => controlled.has(text) ? { sop: controlled.get(text), status: 'ok', candidateCount: 1 } : native.parse(text),
    close: () => native.close(),
  }, selection);
  try {
    for (const row of rows) await reader.parse(row.turns[0]);
    reader.save(snapshot, binding);
  } finally {
    await reader.close();
  }
} else {
  const reader = replaySyntaxReader(loadSyntaxSnapshot(snapshot), selection, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const app = await createSynthesizer({ ...fixtureStore(facts), nluReader: reader });
  const results = [];
  try {
    for (const row of rows) results.push(audit(row, await app.createSession().turn(row.turns[0])));
    reader.finish();
  } finally {
    await app.close();
  }
  const summary = {};
  for (const result of results) {
    const name = result.cohort + (result.expected ? '/nonempty' : '/empty-control');
    const counts = summary[name] ??= { exactCandidateSets: 0, total: 0, verifiedCandidates: 0, references: 0, actions: 0 };
    counts.exactCandidateSets += Number(result.exactCandidateSet);
    counts.total++;
    counts.verifiedCandidates += result.verified;
    counts.references += result.references;
    counts.actions += result.actions;
  }
  console.log(JSON.stringify({ binding, summary, results }, null, 2));
}
