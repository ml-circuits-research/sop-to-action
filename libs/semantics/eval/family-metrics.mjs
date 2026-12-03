import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStageCase, stageCaseDirectory } from '../../evaluation/markdown.mjs';
import { createStageRunner } from '../../evaluation/runner.mjs';
import { parseGraphRules } from '../../kernel/src/graph-rules.mjs';
import { parseSop } from '../../kernel/src/sop.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const stageName = 'syntax_to_semantics';

export function loadCases() {
  const directory = stageCaseDirectory(stageName);
  const ids = new Set();
  return readdirSync(directory).filter(filename => filename.endsWith('.md')).sort().map(filename => {
    const file = new URL(encodeURIComponent(filename), directory);
    const fixture = readStageCase(readFileSync(file, 'utf8'));
    if (fixture.stage !== stageName || ids.has(fixture.id)) throw new Error('Unexpected stage or duplicate case in ' + filename);
    ids.add(fixture.id);
    return fixture;
  });
}

const hasFields = wire => Object.keys(wire.attrs).length > 0;
const hasReference = wire => Object.values(wire.attrs).some(values => values.some(value => value.startsWith('$')));
const hasAbsence = variant => Object.values(variant.absent ?? {}).some(slots => slots.length > 0);
const expectedWires = variant => parseSop(variant.expected);

export function inspectCase(fixture, receipt, guardedRules = new Set()) {
  const alternatives = (fixture.resultPolicy ?? 'alternatives') === 'alternatives';
  const variants = alternatives ? fixture.variants ?? [{
    name: 'Expected output', expected: fixture.expected ?? '', absent: fixture.absent,
  }] : [];
  const required = parseSop(fixture.required ?? '');
  const forbidden = parseSop(fixture.forbidden ?? '');
  const declared = [...required, ...variants.flatMap(expectedWires)];
  const check = id => receipt.criteria.find(criterion => criterion.id === id);
  const binding = check(alternatives ? 'output_bindings' : 'required_pattern');
  const matched = variants.find(variant => variant.name === receipt.variant);
  const matchedWires = binding?.status === 'pass' ? (alternatives && matched ? expectedWires(matched) : required) : [];
  const bound = matchedWires.filter(hasFields);
  const witnessedIds = new Set(matchedWires.flatMap((wire, index) =>
    hasFields(wire) ? [binding.evidence.witnesses[index]] : []));
  const empty = variants.length > 0 && variants.every(variant => !expectedWires(variant).length);
  const absence = variants.some(hasAbsence);
  const absencePassed = binding?.status === 'pass' && matched && hasAbsence(matched);
  const forbiddenPassed = check('forbidden_pattern')?.status === 'pass';
  const emptyPassed = empty && receipt.passed && receipt.status === 'quiescent' && receipt.outputCount === 0;
  const checked = declared.length > 0 || forbidden.length > 0 || empty;
  const outputs = receipt.execution?.outputs ?? [];
  const fired = new Set((receipt.execution?.waves ?? []).flatMap(wave =>
    wave.firings.flatMap(firing => (firing.evidence ?? []).map(({ rule }) => rule))).filter(rule => guardedRules.has(rule)));
  return {
    evidence: declared.some(hasFields),
    evidencePassed: bound.length > 0,
    referencesPassed: bound.some(hasReference),
    empty, emptyPassed,
    forbidden: forbidden.length > 0, forbiddenPassed,
    absence, absencePassed: Boolean(absencePassed),
    suppression: empty || forbidden.length > 0 || absence,
    suppressionPassed: emptyPassed || forbiddenPassed || Boolean(absencePassed),
    unchecked: !checked,
    uncheckedWithOutput: !checked && receipt.outputCount > 0,
    unscoredOutputWires: outputs.filter(wire => !witnessedIds.has(wire.id)).length,
    outputTypes: new Set(outputs.map(wire => wire.type)),
    checkedTypes: new Set(bound.map(wire => wire.type)),
    forbiddenTypes: new Set(forbiddenPassed ? forbidden.map(wire => wire.type) : []),
    absenceTypes: new Set(absencePassed ? matchedWires
      .filter(wire => matched.absent?.[wire.id]?.length).map(wire => wire.type) : []),
    guardedRulesFired: fired,
  };
}

const metrics = ['evidence', 'evidencePassed', 'referencesPassed', 'empty', 'emptyPassed', 'forbidden', 'forbiddenPassed',
  'absence', 'absencePassed', 'suppression', 'suppressionPassed', 'unchecked', 'uncheckedWithOutput', 'unscoredOutputWires'];

function aggregate(rows) {
  return {
    cases: rows.length,
    passed: rows.filter(({ receipt }) => receipt.passed).length,
    ...Object.fromEntries(metrics.map(key => [key, rows.reduce((total, row) => total + Number(row[key]), 0)])),
    casesWithGuardedFirings: rows.filter(row => row.guardedRulesFired.size).length,
    guardedRulesFired: [...new Set(rows.flatMap(row => [...row.guardedRulesFired]))].sort(),
  };
}

export function measureFamilies(fixtures = loadCases()) {
  const { program: [{ stage, fingerprint }] } = compileWireProgram(null, stageName);
  const worlds = stage.ruleWorlds.map(path => readFileSync(new URL('../../../knowledge/stages/' + path, import.meta.url), 'utf8'));
  const guardedRules = new Set(parseGraphRules(worlds.join('\n')).filter(rule => rule.unless.length).map(rule => rule.id));
  const runner = createStageRunner();
  const rows = fixtures.map(fixture => {
    if (fixture.stage !== stageName) throw new Error('Expected ' + stageName + ' case ' + fixture.id);
    const receipt = runner.run(fixture, { captureExecution: true });
    return { fixture, receipt, ...inspectCase(fixture, receipt, guardedRules) };
  });
  const totals = aggregate(rows);
  const coverage = [...stage.outputTypes].sort().map(type => ({
    type,
    observed: rows.filter(row => row.outputTypes.has(type)).length,
    evidenceChecked: rows.filter(row => row.checkedTypes.has(type)).length,
    targetedSuppression: rows.filter(row => row.forbiddenTypes.has(type) || row.absenceTypes.has(type)).length,
  }));
  return {
    stage: stageName, fingerprint, strategies: [...new Set(rows.flatMap(({ receipt }) => receipt.strategy ?? []))].sort(),
    totals,
    families: Object.entries(Object.groupBy(rows, ({ fixture }) => fixture.family))
      .sort(([a], [b]) => a.localeCompare(b, 'en')).map(([family, entries]) => ({ family, ...aggregate(entries) })),
    outputTypes: coverage,
    gaps: {
      neverObservedOutputs: coverage.filter(({ observed }) => observed === 0).map(({ type }) => type),
      noPositiveEvidenceCheck: coverage.filter(({ evidenceChecked }) => evidenceChecked === 0).map(({ type }) => type),
      noTargetedSuppression: coverage.filter(({ targetedSuppression }) => targetedSuppression === 0).map(({ type }) => type),
      guardedRulesNeverFired: [...guardedRules].filter(rule => !totals.guardedRulesFired.includes(rule)).sort(),
    },
    failures: rows.filter(({ receipt }) => !receipt.passed).map(({ receipt }) => ({ id: receipt.id, error: receipt.error })),
  };
}

export function formatReport(report) {
  const body = (name, row) => [
    name, row.cases, row.passed, row.evidencePassed + '/' + row.evidence, row.referencesPassed,
    row.emptyPassed + '/' + row.empty, row.forbiddenPassed + '/' + row.forbidden,
    row.absencePassed + '/' + row.absence, row.unchecked, row.unscoredOutputWires, row.guardedRulesFired.length,
  ].join(' | ');
  const list = values => values.length ? values.join(', ') : 'none';
  return [
    '# ' + report.stage + ' · ' + report.strategies.join(', '), '',
    '| Family | Cases | Runner passes | Evidence | References | Empty | Forbidden | Absent slots | Unchecked | Unscored wires | Guarded rules fired |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...report.families.map(row => '| ' + body(row.family, row) + ' |'),
    '| ' + body('**All**', report.totals) + ' |',
    '', 'Never observed public output types — ' + list(report.gaps.neverObservedOutputs),
    'Public output types without a passed field check — ' + list(report.gaps.noPositiveEvidenceCheck),
    'Public output types without targeted suppression — ' + list(report.gaps.noTargetedSuppression),
    'Declared guarded rules never observed firing — ' + list(report.gaps.guardedRulesNeverFired),
    ...report.failures.map(({ error }) => error),
  ].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--json')) {
    throw new Error('Usage: node libs/semantics/eval/family-metrics.mjs [--json]');
  }
  const report = measureFamilies();
  console.log(args.length ? JSON.stringify(report, null, 2) : formatReport(report));
  if (report.failures.length) process.exitCode = 1;
}
