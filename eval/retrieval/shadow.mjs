import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { attrFirst, attrValues } from '../../src/core/sop.mjs';
import { evaluateExternalTurn } from '../external/indicators.mjs';
import { digest, readPool, sampleCases } from '../external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../external/syntax-snapshot.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const shadowSeed = 'conversation-transfer-02';
const priorSeed = 'general-transfer-01';
const developmentSeed = 'capability-development-label-audit-v1';
const beforeDigest = 'b6a2ec207d80b9e2796beda108b127eb383bb942142395a61353075aaa4b3415';
const snapshotDigest = '031ffdbd62e89bdfb95db7a6d70203b59ce32c1976b8a50435c92cf9b9b3443c';
const baselineRevision = '0c40dd11c138c3a93d5f36410ecf63bf6562cdf8';
const policyDigest = '70c6fa5a991288cdf0ac0db18d122206d363cd8e31a1155b94c766b53362d7b0';
const descriptorDigest = '885773290b4ea294308760537fb39308a410493983af356a67209eac89eb7af0';
const stageNames = ['syntax_to_plan', 'plan_refinement', 'plan_to_tool', 'tool_execution', 'result_to_reply', 'realization'];

function developmentAudit() {
  const { cases, manifestDigest } = readPool('wildbench-100');
  const excluded = new Set(sampleCases(cases, 10, 'stage-review-v1').map(({ id }) => id));
  const selected = cases.filter(({ id }) => !excluded.has(id))
    .map((entry) => ({ entry, hash: digest(developmentSeed + '\0' + entry.id) }))
    .sort((left, right) => left.hash < right.hash ? -1 : left.hash > right.hash ? 1 : 0)
    .slice(0, 45).map(({ entry }) => entry);
  const byCheck = {};
  let recognized = 0;
  const keys = [];
  for (const { id, turns } of selected) {
    const user = turns.at(-1);
    keys.push([id, turns.length, user]);
    const { checks } = evaluateExternalTurn({ user, reply: null });
    if (checks.length > 0) recognized++;
    for (const { name } of checks) byCheck[name] = (byCheck[name] ?? 0) + 1;
  }
  return {
    pool: 'wildbench-100', manifestDigest, seed: developmentSeed, excludedConversations: excluded.size,
    selectedDigest: digest(JSON.stringify(keys)), turns: selected.length, checkRecognized: recognized, byCheck,
    automaticallyLabeled: 0, unscored: selected.length, outOfCatalog: 'unestablished',
  };
}

function readPinned(path, expected, label) {
  const data = readFileSync(path);
  if (digest(data) !== expected) throw new Error(label + ' does not match its pinned SHA-256');
  return JSON.parse(data);
}

function baselineInputs() {
  const reportPath = resolve(root, 'build/eval/context-transfer-02.before.json');
  const snapshotPath = resolve(root, 'build/eval/context-transfer-02.syntax.json');
  const report = readPinned(reportPath, beforeDigest, 'Baseline report');
  readPinned(snapshotPath, snapshotDigest, 'Baseline syntax snapshot');
  const snapshot = loadSyntaxSnapshot(snapshotPath);
  const { cases, manifestDigest } = readPool('wildchat-1m');
  const selected = sampleCases(cases, 1, shadowSeed);
  const prior = new Set(sampleCases(cases, 1, priorSeed).map(({ id }) => id));
  const binding = { pool: 'wildchat-1m', manifestDigest, sampleSeed: shadowSeed, percent: 1, nlu: 'brainvss' };
  if (selected.some(({ id }) => prior.has(id))) throw new Error('Reserved samples overlap');
  if (Object.entries(binding).some(([name, value]) => report[name] !== value)
      || JSON.stringify(report.stageOrder) !== JSON.stringify(stageNames)
      || selected.length !== report.results.length || snapshot.reader !== report.nlu) {
    throw new Error('Baseline report is not bound to the expected sample');
  }
  const reader = replaySyntaxReader(snapshot, selected, binding);
  const turns = selected.flatMap(({ id, category, turns }, i) => {
    const recorded = report.results[i];
    if (recorded.id !== id || recorded.category !== category || recorded.transcript.length !== turns.length) {
      throw new Error('Baseline conversation identity mismatch');
    }
    return turns.map((user, n) => {
      const expected = recorded.transcript[n];
      if (expected.user !== user || expected.n !== n + 1 || expected.stages.length !== stageNames.length
          || expected.stages.some(({ name, status, outputCount }, j) =>
            name !== stageNames[j] || status !== 'quiescent' || !Number.isSafeInteger(outputCount) || outputCount < 0)) {
        throw new Error('Baseline turn identity or stage evidence mismatch');
      }
      return { id: String(i + 1) + '.' + String(n + 1), prompt: user, expected };
    });
  });
  if (turns.length !== 333 || report.summary.turns !== turns.length) throw new Error('Unexpected reserved turn count');
  return { report, snapshot, selected, reader, turns };
}

function sourceCapability(turn) {
  const { circuit } = turn;
  const receipts = circuit.byType('exec.receipt').filter((wire) => attrFirst(wire, 'scope') === 'tool_execution');
  const [reply] = circuit.byType('chat.reply');
  const source = circuit.get(attrFirst(reply, 'source'));
  if (receipts.length !== 1 || source?.type !== 'tool.result') {
    throw new Error('The baseline tool-active turn lacks the expected single result receipt');
  }
  const [receipt] = receipts;
  const call = circuit.get(attrFirst(receipt, 'activation'));
  const step = call && circuit.get(attrFirst(call, 'input'));
  const relation = attrFirst(step, 'relation');
  if (call?.type !== 'tool.lookup' || attrFirst(receipt, 'operation') !== call.type
      || receipt.id !== 'receipt.' + call.id || !attrValues(receipt, 'writes').includes(source.id)
      || step?.type !== 'plan.step' || attrFirst(source, 'step') !== step.id
      || attrFirst(source, 'label') !== attrFirst(step, 'label') || attrFirst(source, 'relation') !== relation
      || attrFirst(source, 'status') !== 'missing' || attrValues(source, 'evidence').length !== 0) {
    throw new Error('Baseline lookup evidence did not match the recorded missing result');
  }
  if (relation === 'description') return 'description';
  if (relation === 'coordinates') return 'property';
  throw new Error('Unmapped baseline lookup relation');
}

async function verifyFiring(runtimeDir, inputs) {
  const git = (args) => spawnSync('git', ['-C', runtimeDir, ...args], { encoding: 'utf8' });
  const revision = git(['rev-parse', 'HEAD']);
  if (revision.status !== 0 || revision.stdout.trim() !== baselineRevision
      || git(['diff', 'HEAD', '--quiet', '--', 'src', 'knowledge']).status !== 0) {
    throw new Error('Expected the unmodified ' + baselineRevision + ' baseline checkout');
  }
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtimeDir, 'src/index.mjs')).href);
  const store = resolve(root, 'knowledge/data/browser.sqlite');
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(store)) hash.update(chunk);
  const databaseDigest = hash.digest('hex');
  const synth = await createSynthesizer({ storage: 'sqlite', sqlitePath: store, nluReader: inputs.reader });
  const verified = new Map();
  let i = 0;
  try {
    for (const { turns } of inputs.selected) {
      const session = synth.createSession();
      for (const text of turns) {
        const { id, expected } = inputs.turns[i++];
        const actual = await session.turn(text);
        const actualStages = actual.stages.map(({ name, status, outputCount }) => ({ name, status, outputCount }));
        if (actual.reply !== expected.assistant || actual.meta.status !== expected.outcome
            || actual.meta.nluStatus !== expected.nlu.status || actual.meta.candidates !== expected.nlu.candidates
            || JSON.stringify(actualStages) !== JSON.stringify(expected.stages)) {
          throw new Error('Baseline replay differs at ordered turn ' + i);
        }
        if (expected.stages[3].outputCount > 0) verified.set(id, sourceCapability(actual));
      }
    }
    inputs.reader.finish();
  } finally {
    await synth.close();
  }
  if (verified.size !== 1) throw new Error('Expected one verified baseline tool activation');
  return { verified, databaseDigest };
}

function rankShadow(turns) {
  const queries = turns.map(({ id, prompt }) => ({ id, prompt }));
  const child = spawnSync(process.execPath, [resolve(root, 'eval/retrieval/run.mjs'), '--cases', '-', '--repeats', '1'], {
    input: JSON.stringify(queries), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  if (child.error) throw child.error;
  if (child.status !== 0) {
    if (child.stderr) process.stderr.write(child.stderr);
    throw new Error('Offline shadow ranker failed');
  }
  return JSON.parse(child.stdout);
}

function tally(methods, turns, verified, policy) {
  return Object.fromEntries(Object.entries(policy.methods).map(([method, { minimumScore }]) => {
    const rows = methods[method]?.rows;
    if (!Array.isArray(rows) || rows.length !== turns.length) throw new Error('Shadow rankings do not cover the sample');
    const counts = { shortlisted: 0, abstained: 0, shortlistedWithZeroGrounding: 0,
      shortlistedWithZeroToolOutput: 0, shortlistedWithVerifiedFiring: 0, shortlistedMatchingVerifiedCapability: 0 };
    for (const [index, { id, ranks }] of rows.entries()) {
      const observed = turns[index];
      const [first, second] = ranks;
      if (observed.id !== id || !first || !Number.isFinite(first.score) || !second || !Number.isFinite(second.score)) {
        throw new Error('Shadow ranking identity or score mismatch');
      }
      const accepted = first.score >= minimumScore && first.score - second.score + Number.EPSILON >= policy.minimumMargin;
      if (!accepted) {
        counts.abstained++;
        continue;
      }
      counts.shortlisted++;
      if (observed.expected.stages[0].outputCount === 0) counts.shortlistedWithZeroGrounding++;
      if (observed.expected.stages[3].outputCount === 0) counts.shortlistedWithZeroToolOutput++;
      if (verified.has(id)) counts.shortlistedWithVerifiedFiring++;
      if (verified.get(id) === first.id) counts.shortlistedMatchingVerifiedCapability++;
    }
    return [method, counts];
  }));
}

const { values } = parseArgs({ options: { 'baseline-runtime': { type: 'string' }, 'audit-only': { type: 'boolean' } } });
const development = developmentAudit();
if (values['audit-only']) {
  console.log(JSON.stringify({ development }, null, 2));
} else {
  if (!values['baseline-runtime']) throw new Error('Pass --baseline-runtime with a checkout of 0c40dd1');
  const inputs = baselineInputs();
  const { verified, databaseDigest } = await verifyFiring(values['baseline-runtime'], inputs);
  const policy = readPinned(resolve(root, 'eval/fixtures/capability-retrieval/policy.json'), policyDigest, 'Ranking policy');
  const ranks = rankShadow(inputs.turns);
  if (ranks.descriptorDigest !== descriptorDigest) throw new Error('Shadow catalog differs from the frozen descriptor set');
  console.log(JSON.stringify({
    development,
    shadow: {
      pool: inputs.report.pool, seed: shadowSeed, priorDisjointSeed: priorSeed, conversations: inputs.selected.length,
      turns: inputs.turns.length, sampleDigest: inputs.snapshot.sample, transcriptReportDigest: beforeDigest,
      syntaxSnapshotDigest: snapshotDigest, descriptorDigest, policyDigest,
      baselineRevision, databaseDigest, modelRevision: ranks.model.revision,
      turnsWithGroundingOutput: inputs.report.summary.stageProgress.all.through.syntax_to_plan,
      verifiedToolFirings: verified.size, sourcedAnswers: inputs.report.summary.outcomes.found ?? 0, semanticLabels: 0,
      methods: tally(ranks.methods, inputs.turns, verified, policy),
    },
  }, null, 2));
}
