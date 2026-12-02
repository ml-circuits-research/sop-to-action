import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst, attrValues, formatSop, parseSop, writeVal } from '../../src/core/sop.mjs';
import { createSynthesizer } from '../../src/index.mjs';
import { loadCoverageCatalog, scoreCoverageTurn } from './world-coverage.mjs';

const readers = ['hmm-rules', 'spacy'];
const probes = [
  {
    original: 'k.cul.crime_and_punishment',
    edit: 'title',
    interpretation: 'Coordination is a plausible reading. Grouping the words as one catalog title suffices for retrieval.',
  },
  {
    original: 'k.cul.printing',
    edit: 'gerund',
    interpretation: 'The readers assign different grammatical roles to the same word. The nominal reading suffices for retrieval in this probe.',
  },
  {
    original: 'k.cul.martin_luther_king_jr',
    edit: 'suffix',
    interpretation: 'Both syntax outputs omit the abbreviation period. Restoring it is sufficient for exact lookup. A change to lookup normalization could also address this mismatch.',
  },
  {
    original: 'k.cul.general_relativity',
    edit: 'control',
    interpretation: 'Both readers succeed with their original, different syntax representations. An explicit complete nominal preserves the answer and provenance.',
  },
];

const string = (text) => writeVal(text, 'string');
const ref = (id) => writeVal(id, 'ref');

function completeNominal(sop, scenario, edit) {
  const wires = parseSop(sop);
  const clauses = wires.filter(({ type }) => type === 'syntax.clause');
  assert.equal(clauses.length, 1, 'The intervention requires one syntax clause');
  const [clause] = clauses;
  const role = ['subject', 'complement'].find((slot) => {
    const nominal = wires.find((wire) => wire.id === attrFirst(clause, slot));
    return /^(what|who)$/iu.test(attrFirst(nominal, 'head', ''));
  });
  assert.ok(role, 'The intervention requires the original WH role');
  const targetRole = role === 'subject' ? 'complement' : 'subject';
  const target = wires.find((wire) => wire.id === attrFirst(clause, targetRole));

  if (edit === 'gerund' && !target) {
    const copula = attrFirst(clause, 'auxiliary');
    assert.equal(attrFirst(clause, 'verb'), scenario.name);
    assert.match(copula, /^is$/iu);
    delete clause.attrs.auxiliary;
    clause.attrs.verb = [string(copula)];
    clause.attrs[targetRole] = [ref('probe.target')];
    wires.push({ id: 'probe.target', type: 'syntax.nominal', attrs: { head: [string(scenario.name)] } });
    return formatSop(wires);
  }

  assert.ok(target, 'The intervention requires the original target role');
  if (edit === 'suffix') {
    assert.equal(target.type, 'syntax.nominal');
    const head = attrFirst(target, 'head');
    const assembled = [...attrValues(target, 'dependent'), head].join(' ');
    assert.ok(assembled === scenario.name || `${assembled}.` === scenario.name);
    if (assembled !== scenario.name) target.attrs.head = [string(`${head}.`)];
    return formatSop(wires);
  }

  const conjuncts = new Set();
  if (edit === 'title' && target.type === 'syntax.coordination') {
    for (const conjunct of attrValues(target, 'conjunct')) conjuncts.add(conjunct);
  } else {
    assert.equal(target.type, 'syntax.nominal');
  }
  if (edit === 'control') delete clause.attrs.modifier;
  target.type = 'syntax.nominal';
  target.attrs = { head: [string(scenario.name)] };
  return formatSop(wires.filter(({ id }) => !conjuncts.has(id)));
}

function observation(scenario, turn) {
  const result = turn.circuit.byType('fact.result')[0];
  return {
    engine: turn.nlu.engine,
    syntax: turn.nlu.sop,
    status: turn.meta.status,
    key: attrFirst(result, 'key'),
    source: parseSop(attrFirst(result, 'evidence', '')).map((wire) => ({
      original: attrFirst(wire, 'original'),
      world: attrFirst(wire, 'world'),
      revision: attrFirst(wire, 'revision'),
    })),
    checks: scoreCoverageTurn(scenario, turn),
  };
}

export async function runNominalDifferential() {
  const catalog = loadCoverageCatalog();
  const report = probes.map(({ original, edit, interpretation }) => {
    const scenario = catalog.cases.find((item) => item.rows.some((row) => row.original === original));
    assert.ok(scenario, `Missing pinned fixture ${original}`);
    assert.equal(scenario.status, 'answered', `Expected a unique reference answer for ${original}`);
    return { scenario, edit, interpretation, observations: [] };
  });
  for (const reader of readers) {
    const synth = await createSynthesizer({ nluStrategy: reader, strategy: 'wire', storage: 'memory' });
    try {
      for (const { scenario, edit, observations } of report) {
        const baseline = await synth.createSession().turn(scenario.prompt);
        assert.equal(baseline.nlu.engine, reader, `Expected live ${reader} syntax`);
        const syntaxSopOverride = completeNominal(baseline.nlu.sop, scenario, edit);
        const replay = await synth.createSession().turn(scenario.prompt, { syntaxSopOverride });
        assert.equal(replay.nlu.engine, 'override');
        assert.equal(attrFirst(baseline.circuit.get('turn.raw'), 'text'), scenario.prompt);
        assert.equal(attrFirst(replay.circuit.get('turn.raw'), 'text'), scenario.prompt);
        observations.push({ reader, observed: observation(scenario, baseline), replay: observation(scenario, replay) });
      }
    } finally {
      await synth.close();
    }
  }
  return report.map(({ scenario, ...entry }) => ({
    prompt: scenario.prompt,
    expected: scenario.rows.map(({ original, world, revision }) => ({ original, world, revision })),
    ...entry,
  }));
}

function printSummary(report) {
  for (const { prompt, expected, interpretation, observations } of report) {
    console.log(`\n${prompt}\n${interpretation}`);
    for (const { original, world, revision } of expected) {
      console.log(`  Pinned reference @${original} in ${world} SHA-256=${revision}`);
    }
    for (const { reader, observed, replay } of observations) {
      console.log(`  ${reader} reported ${observed.status}${observed.key ? ` for ${JSON.stringify(observed.key)}` : ''}`);
      for (const line of observed.syntax.split('\n')) console.log(`    ${line}`);
      console.log(`  Syntax override reported ${replay.status}${replay.key ? ` for ${JSON.stringify(replay.key)}` : ''}`);
      for (const line of replay.syntax.split('\n')) console.log(`    ${line}`);
      console.log(`    ${JSON.stringify(replay.checks)}`);
    }
  }
}

const passed = ({ checks }) => checks.delivery && checks.evidence && checks.orderShape;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { json: { type: 'boolean' }, strict: { type: 'boolean' } } });
  const report = await runNominalDifferential();
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else printSummary(report);
  if (values.strict && report.some(({ edit, observations }) => observations
    .some(({ observed, replay }) => !passed(replay) || (edit === 'control' && !passed(observed))))) {
    process.exitCode = 1;
  }
}
