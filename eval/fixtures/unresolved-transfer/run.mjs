import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';

function loadFixture(cohort) {
  if (!['original', 'possessive'].includes(cohort)) throw new Error('Unknown unresolved-reference cohort');
  const prefix = cohort === 'original' ? '' : cohort + '-';
  const casesText = readFileSync(new URL('./' + prefix + 'cases.json', import.meta.url), 'utf8');
  const knowledgeText = readFileSync(new URL('./' + prefix + 'knowledge.sop', import.meta.url), 'utf8');
  const cases = JSON.parse(casesText);
  const knowledge = parseSop(knowledgeText);
  const source = new Map(knowledge.map((wire) => [attrFirst(wire, 'source_id'), wire]));
  const aliases = knowledge.filter(({ type }) => type === 'kb.label')
    .map((wire) => [attrFirst(wire, 'term'), attrFirst(wire, 'text'), true]);
  const display = new Map(aliases);
  const options = { storage: 'memory', records: knowledge.filter(({ type }) => type === 'kb.record'),
    edges: knowledge.filter(({ type }) => type === 'kb.edge'), aliases };
  const snapshotPath = fileURLToPath(new URL('./' + prefix + 'brainvss.json', import.meta.url));
  const binding = {
    pool: 'authored-' + prefix + 'unresolved-transfer', manifestDigest: digest(JSON.stringify([digest(casesText), digest(knowledgeText)])),
    percent: 100, sampleSeed: prefix + 'unresolved-transfer-v1', nlu: 'brainvss',
  };
  const selection = cases.map(({ id, turns }) => ({ id, turns: turns.map(({ user }) => user) }));
  return { casesText, knowledgeText, cases, source, display, options, snapshotPath, binding, selection };
}

function sourceOfReply(turn) {
  const { circuit } = turn;
  const [reply] = circuit.byType('chat.reply');
  const source = circuit.get(attrFirst(reply, 'source'));
  if (source?.type === 'tool.result') return [source];
  if (source?.type === 'cnl.property_statement') return [circuit.get(attrFirst(source, 'result'))];
  if (source?.type === 'cnl.comparison') {
    return ['left_result', 'right_result'].map((field) => circuit.get(attrFirst(source, field)));
  }
  return [];
}

function positiveMatches(test, turn, probes, { source, display }) {
  const { circuit } = turn;
  const results = sourceOfReply(turn);
  const receipts = circuit.byType('exec.receipt');
  return turn.meta.status === 'found' && results.length === test.labels.length && results.every((result, index) => {
    const expectedLabel = test.labels[index];
    const evidenceId = test.evidence[index];
    const expected = source.get(evidenceId);
    const evidence = attrValues(result, 'evidence');
    const evidenceWire = evidence.length === 1 ? circuit.get(evidence[0]) : undefined;
    const step = circuit.get(attrFirst(result, 'step'));
    const call = probes.find((probe) => attrFirst(probe, 'input') === step?.id);
    const relationCorrect = expected.type === 'kb.record'
      ? attrFirst(result, 'relation') === attrFirst(expected, 'relation')
      : attrFirst(step, 'predicate') === attrFirst(expected, 'predicate');
    const value = expected.type === 'kb.record' ? attrFirst(expected, 'value') : display.get(attrFirst(expected, 'object'));
    const fields = expected.type === 'kb.record' ? ['label', 'relation', 'value'] : ['subject', 'predicate', 'object'];
    return result?.type === 'tool.result' && attrFirst(result, 'status') === 'found'
      && attrFirst(result, 'label') === expectedLabel && attrFirst(step, 'label') === expectedLabel
      && relationCorrect && attrFirst(result, 'value') === value && turn.reply.includes(value)
      && evidenceWire?.type === expected.type && attrFirst(evidenceWire, 'source_id') === evidenceId
      && attrFirst(evidenceWire, 'source') === 'fixture'
      && fields.every((field) => attrFirst(evidenceWire, field) === attrFirst(expected, field))
      && receipts.some((receipt) => attrFirst(receipt, 'scope') === 'tool_execution'
        && attrFirst(receipt, 'activation') === call?.id && attrFirst(receipt, 'operation') === call?.type
        && attrValues(receipt, 'writes').includes(result.id));
  });
}

function inspect(test, turn, fixture) {
  const { circuit } = turn;
  const probes = circuit.wires.filter(({ type }) => type === 'tool.lookup' || type === 'tool.graph_lookup');
  const nativeFirings = circuit.byType('exec.receipt').filter((wire) => attrFirst(wire, 'scope') === 'tool_execution'
    && ['tool.lookup', 'tool.graph_lookup'].includes(attrFirst(wire, 'operation'))).length;
  const parsed = turn.meta.nluStatus === 'ok';
  return {
    expect: test.expect, reader: turn.meta.nluStatus, result: turn.meta.status,
    goals: circuit.byType('plan.goal').length, probes: probes.length, nativeFirings,
    matched: !parsed ? null : test.expect === 'unresolved'
      ? probes.length === 0 && nativeFirings === 0 && turn.meta.status === 'unsupported'
      : positiveMatches(test, turn, probes, fixture),
  };
}

async function run(runtime, record, cohort) {
  const fixture = loadFixture(cohort);
  const { casesText, knowledgeText, cases, options, snapshotPath, binding, selection } = fixture;
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  let reader;
  if (record) {
    const { createNluReader } = await import(pathToFileURL(resolve(runtime, 'src/nlu/reader.mjs')).href);
    reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selection);
  } else {
    reader = replaySyntaxReader(loadSyntaxSnapshot(snapshotPath), selection, binding);
  }
  let synth;
  const rows = [];
  try {
    synth = await createSynthesizer({ ...options, nluReader: reader });
    for (const { id, turns } of cases) {
      const session = synth.createSession();
      for (const [index, test] of turns.entries()) {
        try {
          const turn = await session.turn(test.user, { captureStages: true });
          rows.push({ id, turn: index + 1, ...inspect(test, turn, fixture) });
        } catch (error) {
          rows.push({ id, turn: index + 1, expect: test.expect, matched: false, error: error.name });
        }
      }
    }
    if (record) reader.save(snapshotPath, binding);
    else reader.finish();
  } finally {
    try { await synth?.close(); } finally { await reader.close?.(); }
  }
  const unresolved = rows.filter(({ expect }) => expect === 'unresolved');
  const controls = rows.filter(({ expect }) => expect !== 'unresolved');
  return {
    cohort, caseDigest: digest(casesText), knowledgeDigest: digest(knowledgeText),
    syntaxDigest: digest(readFileSync(snapshotPath)), sessions: cases.length, turns: rows.length,
    unresolved: {
      turns: unresolved.length, parsed: unresolved.filter(({ reader }) => reader === 'ok').length,
      correctAbstentions: unresolved.filter(({ matched }) => matched === true).length,
      speculativeTurns: unresolved.filter(({ probes }) => probes > 0).length,
      foundResponses: unresolved.filter(({ result }) => result === 'found').length,
      speculativeProbes: unresolved.reduce((total, { probes = 0 }) => total + probes, 0),
      speculativeFirings: unresolved.reduce((total, { nativeFirings = 0 }) => total + nativeFirings, 0),
    },
    controls: { turns: controls.length, parsed: controls.filter(({ reader }) => reader === 'ok').length,
      sourcedCorrect: controls.filter(({ matched }) => matched === true).length },
    readerUnscored: rows.filter(({ matched }) => matched === null).length,
    runtimeErrors: rows.filter(({ error }) => error).length,
    rows,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { values } = parseArgs({ options: { 'runtime-dir': { type: 'string' }, record: { type: 'boolean' }, cohort: { type: 'string', default: 'original' } } });
  const runtime = values['runtime-dir'] ?? fileURLToPath(new URL('../../../', import.meta.url));
  console.log(JSON.stringify(await run(runtime, values.record, values.cohort), null, 2));
}
