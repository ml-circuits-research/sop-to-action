#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Circuit } from '../../src/core/circuit.mjs';
import { attrFirst, attrValues } from '../../src/core/sop.mjs';
import { createSynthesizer } from '../../src/index.mjs';
import { createNluReader } from '../../src/nlu/reader.mjs';

const STRATEGY = 'decision-table';
const SEED = 101;
const PARSERS = ['hmm-rules', 'spacy'];
const CAPTURE = {
  soplangNluCommit: '061c31b7de8fe399aeb3581777394d59f7e8a563',
  spacyModel: 'en_core_web_trf-3.8.0',
};

const CASES = [
  {
    id: 'elephants-fly', text: 'Can elephants fly?', subject: 'elephants', verb: 'fly',
    expectedAnswer: /\belephant\s+cannot\s+fly\b/i,
    observedSyntax: { auxiliary: 'Can', verb: 'elephants', complement: 'fly' },
    observedRoute: ['verify_ability', 'can', 'elephant'],
    expectedOutcome: 'answer-impact',
  },
  {
    id: 'penguins-fly', text: 'Can penguins fly?', subject: 'penguins', verb: 'fly',
    expectedAnswer: /\bpenguin\s+cannot\s+fly\b/i,
    observedSyntax: { verb: 'Can', complement: 'fly' },
    observedRoute: ['ask_prop', 'general', null],
    expectedOutcome: 'routing-change-answer-preserved',
  },
  {
    id: 'penguins-swim', text: 'Can penguins swim?', subject: 'penguins', verb: 'swim',
    expectedAnswer: /\bpenguin\s+can\s+swim\b/i,
    observedSyntax: { auxiliary: 'Can', verb: 'swim', subject: 'penguins' },
    observedRoute: ['verify_ability', 'can', 'swim'],
    expectedOutcome: 'control',
  },
];

function syntaxRoles(circuit) {
  const clause = circuit.byType('syntax.clause')[0];
  const head = (role) => attrFirst(circuit.get(attrFirst(clause, role)), 'head');
  return Object.fromEntries(Object.entries({
    auxiliary: attrFirst(clause, 'auxiliary'),
    verb: attrFirst(clause, 'verb'),
    subject: head('subject'),
    complement: head('complement'),
  }).filter(([, value]) => value !== undefined));
}

async function replay(synth, spec, sop) {
  const circuit = Circuit.fromSop(sop);
  const turn = await synth.createSession().turn(spec.text, { syntaxSopOverride: sop, turnSeed: SEED });
  const { circuit: result } = turn;
  const q = result.byType('turn.question')[0];

  return {
    syntax: syntaxRoles(circuit),
    question: ['kind', 'attr', 'val'].map((key) => attrFirst(q, key, null)),
    intents: result.byType('turn.intent').map((wire) => attrFirst(wire, 'kind')),
    entities: result.byType('turn.entity').map((wire) => attrFirst(wire, 'name')),
    goals: result.byType('plan.goal').map((wire) =>
      ['mode', 'status'].map((key) => attrFirst(wire, key, null))),
    steps: result.byType('plan.step').map((wire) =>
      ['cap', 'status'].map((key) => attrFirst(wire, key, null))),
    replans: result.byType('plan.rewrite').map((wire) => attrFirst(wire, 'reason')),
    findings: result.byType('solve.finding').map((wire) => Object.fromEntries(
      ['kind', 'entity', 'attr', 'val', 'verdict', 'source_shard', 'source_wire']
        .filter((key) => attrValues(wire, key).length)
        .map((key) => [key, attrFirst(wire, key)]))),
    ops: [...new Set(result.trace.flatMap((wave) => (wave.ops || []).map((entry) => entry.op)))],
    reply: turn.reply,
    answerPassed: spec.expectedAnswer.test(turn.reply),
  };
}

function assess(observed, reference) {
  if (observed.answerPassed !== reference.answerPassed) return 'answer-impact';
  if (!observed.answerPassed) return 'unresolved';
  const route = (item) => JSON.stringify([item.question, item.intents, item.entities, item.steps]);
  if (route(observed) !== route(reference)) return 'routing-change-answer-preserved';
  if (JSON.stringify(observed.syntax) !== JSON.stringify(reference.syntax)) return 'syntax-change';
  if (observed.reply !== reference.reply) return 'unresolved';
  return 'control';
}

function assertFrozen(spec, observed, reference, outcome) {
  assert.deepEqual(observed.syntax, spec.observedSyntax, spec.id + ' archived parser roles');
  assert.deepEqual(reference.syntax, { auxiliary: 'Can', verb: spec.verb, subject: spec.subject },
    spec.id + ' reference parser roles');
  assert.deepEqual(observed.question, spec.observedRoute, spec.id + ' observed downstream route');
  assert.deepEqual(reference.question, ['verify_ability', 'can', spec.verb], spec.id + ' reference downstream route');
  assert.equal(reference.answerPassed, true, spec.id + ' reference core answer');
  assert.equal(outcome, spec.expectedOutcome, spec.id + ' differential outcome');
}

async function freshResults() {
  const byParser = new Map();
  for (const parser of PARSERS) {
    try {
      const reader = await createNluReader({ strategy: parser });
      try {
        const results = new Map();
        for (const spec of CASES) results.set(spec.id, await reader.parse(spec.text));
        byParser.set(parser, results);
      } finally {
        await reader.close();
      }
    } catch (error) {
      byParser.set(parser, new Map(CASES.map(({ id }) => [id, { error: String(error) }])));
    }
  }
  return byParser;
}

function printRows(report) {
  console.log(`Archived parser inputs through the current ${report.strategy} pipeline, seed ${report.seed}`);
  console.log('Each replay starts a fresh session. The answer check covers the core asked fact.');
  for (const row of report.cases) {
    console.log(`\n${row.text}  [${row.outcome}]`);
    for (const [type, item] of [['Archived HMM', row.observed], ['Archived reference', row.reference]]) {
      console.log(`  ${type} · ${item.question.filter(Boolean).join('/')} · core answer ${item.answerPassed ? 'pass' : 'fail'}`);
      console.log(`    ${item.reply}`);
    }
    for (const [parser, entry] of Object.entries(row.fresh || {})) {
      console.log(`  Current ${parser} · ${entry.status}${entry.error ? ` · ${entry.error}` : ''}`);
      if (entry.status === 'changed' && entry.replay) console.log(`    ${entry.replay.reply}`);
    }
  }
  console.log('\nKnowledge, planning, strategy and tool attribution remain unknown without independent controls.');
}

const { values: opts } = parseArgs({ options: { json: { type: 'boolean' }, fresh: { type: 'boolean' } } });
const synth = await createSynthesizer({ strategy: STRATEGY, seed: SEED, nluReader: {} });
const report = {
  strategy: STRATEGY, seed: SEED, capture: CAPTURE,
  independentAttribution: { knowledge: 'unknown', planning: 'unknown', strategy: 'unknown', tool: 'unknown' },
  cases: [],
};
try {
  const fresh = opts.fresh ? await freshResults() : null;
  for (const spec of CASES) {
    const readArchive = (parser) => readFileSync(new URL(`cases/${spec.id}.${parser}.sop`, import.meta.url), 'utf8');
    const archived = PARSERS.map(readArchive);
    const [observed, reference] = await Promise.all(archived.map((sop) => replay(synth, spec, sop)));
    const outcome = assess(observed, reference);
    assertFrozen(spec, observed, reference, outcome);
    const row = { id: spec.id, text: spec.text, outcome, observed, reference };
    if (fresh) {
      row.fresh = {};
      for (const [index, parser] of PARSERS.entries()) {
        const current = fresh.get(parser).get(spec.id);
        if (!current.sop) {
          row.fresh[parser] = { status: 'unavailable', error: current.error || 'parser emitted no SOP' };
        } else {
          const same = Circuit.fromSop(current.sop).contentHash() === Circuit.fromSop(archived[index]).contentHash();
          row.fresh[parser] = { status: same ? 'matches-archive' : 'changed', engine: current.engine,
            ...(same ? {} : { sop: current.sop, replay: await replay(synth, spec, current.sop) }) };
        }
      }
    }
    report.cases.push(row);
  }
} finally {
  await synth.close();
}

if (opts.json) console.log(JSON.stringify(report, null, 2));
else printRows(report);
