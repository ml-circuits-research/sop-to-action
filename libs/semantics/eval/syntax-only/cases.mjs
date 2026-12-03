import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { attrFirst as field, attrValues, formatSop, parseSop, readVal } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../src/interpret-goals.mjs';
import { verifyContext } from '../native-session/audit.mjs';
import { measure, nativeSyntax } from './audit.mjs';

const fixtureDir = new URL('./cases/', import.meta.url);
const publicCases = new URL('../../../../eval/cases/', import.meta.url);
const policy = 'native-goal-invariants-v1';
const target = 112;
const contextLimit = 4;
const requestForms = new Set(['imperative', 'interrogative']);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const filename = item => item.scenario + '-' + String(item.round).padStart(2, '0') + '.md';
const sourcePath = scenario => '../../../../../eval/cases/' + scenario + '/chat.md';

function parseNative(body) {
  const wires = parseSop(body);
  assert.deepEqual(nativeSyntax(wires), wires, 'Only native syntax belongs in a fixture circuit');
  assert.equal(new Set(wires.map(wire => wire.id)).size, wires.length, 'Duplicate native syntax wire');
  return wires;
}

function acceptance(syntax) {
  const clauses = syntax.filter(wire => wire.type === 'syntax.clause');
  const relations = syntax.filter(wire => wire.type === 'syntax.relation');
  const incoming = new Set(relations.map(wire => field(wire, 'to')));
  const coordinated = new Set(syntax.filter(wire => wire.type === 'syntax.coordination')
    .flatMap(wire => attrValues(wire, 'conjunct')));
  const requests = clauses.filter(wire => requestForms.has(field(wire, 'form')));
  const matrices = requests.filter(wire => !field(wire, 'ellipsis') && !incoming.has(wire.id) && !coordinated.has(wire.id));
  const status = !syntax.length ? 'missing_syntax' : matrices.length ? 'goal_hypotheses' : 'no_licensed_goal';
  const [matrix] = matrices;
  let structure;
  if (!syntax.length) structure = 'missing-syntax';
  else if (matrices.length > 1) structure = 'multiple-matrices';
  else if (matrix && relations.some(wire => field(wire, 'from') === matrix.id
    && clauses.some(clause => clause.id === field(wire, 'to')) && !field(wire, 'attachment'))) {
    structure = 'matrix-with-clause-attachment';
  } else if (matrix && clauses.length > 1) structure = 'matrix-with-other-clauses';
  else if (matrix) structure = 'single-' + field(matrix, 'form');
  else if (requests.some(wire => coordinated.has(wire.id))) structure = 'coordinated-request-forms';
  else if (requests.length) structure = 'embedded-request-forms';
  else structure = 'no-request-form';
  return {
    policy, status, structure,
    matrixClauses: matrices.map(wire => wire.id).sort(),
    relationshipGroup: matrices.length > 1 ? 'relationship_unresolved' : null,
  };
}

// Compare the native records independently of their addresses and wire order.
// Reference slots retain their order and are described by their neighbours.
function signature(syntax) {
  function describe(wire, labels) {
    return [wire.type, Object.entries(wire.attrs).sort(([a], [b]) => a.localeCompare(b)).map(([slot, tokens]) =>
      [slot, tokens.map(token => {
        const { kind, v } = readVal(token);
        return [kind, kind === 'ref' ? labels.get(v) ?? null : v];
      })])];
  }
  let labels = new Map();
  for (let step = 0; step <= syntax.length; step++) {
    labels = new Map(syntax.map(wire => [wire.id, hash(describe(wire, labels))]));
  }
  return hash([...labels.values()].sort());
}

function block(frame) {
  const role = frame.speaker === 'user' ? 'User' : 'Assistant';
  return '### ' + role + ' position ' + frame.position + '\n\n```sop\n' + formatSop(frame.syntax) + '\n```';
}

function render(item) {
  const stem = filename(item).slice(0, -3);
  return [
    '# ' + stem,
    'Source: [' + item.scenario + '](' + sourcePath(item.scenario) + '), user turn ' + item.round + '.',
    '## Context\n\n' + (item.prior.length ? item.prior.map(block).join('\n\n') : 'No earlier native circuits.'),
    '## Request\n\n' + block(item.current),
    '## Result\n\nApply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.\n\n```json\n'
      + JSON.stringify(item.criteria, null, 2) + '\n```',
  ].join('\n\n') + '\n';
}

function sections(document) {
  const pieces = document.trimEnd().split(/\n## (Context|Request|Result)\n/u);
  assert.deepEqual([pieces[1], pieces[3], pieces[5]], ['Context', 'Request', 'Result'], 'Expected ordered Context, Request and Result sections');
  assert.equal(pieces.length, 7, 'Extra fixture section');
  return [pieces[0], pieces[2].trim(), pieces[4].trim(), pieces[6].trim()];
}

function frameBlocks(text) {
  if (text === 'No earlier native circuits.') return [];
  return text.split(/\n\n(?=### (?:User|Assistant) position )/u).map(part => {
    const match = /^### (User|Assistant) position ([1-9]\d*)\n\n```sop\n([\s\S]*?)\n```$/u.exec(part);
    assert.ok(match, 'Expected one role, position and native SOP per frame');
    const [, speaker, position, sop] = match;
    const numeric = Number(position);
    assert.ok(Number.isSafeInteger(numeric), 'Frame position must be a safe integer');
    return { position: numeric, speaker: speaker.toLowerCase(), syntax: parseNative(sop) };
  });
}

function readCase(name, document) {
  const [header, context, request, result] = sections(document);
  const [, id, scenario, link, round] = /^# ([\w-]+)\n\nSource: \[([\w-]+)\]\(([^)]+)\), user turn ([1-9]\d*)\.\s*$/u.exec(header) ?? [];
  assert.ok(id && link === sourcePath(scenario), 'Expected a repository-authored fixed reference');
  const [current, extra] = frameBlocks(request);
  const prior = frameBlocks(context);
  assert.ok(current && !extra && current.speaker === 'user', 'Expected one current user reading');
  assert.ok(prior.length <= contextLimit, 'Fixture context window exceeded');
  assert.ok(prior.every((frame, index) => frame.position < current.position
    && (!index || prior[index - 1].position < frame.position)), 'Prior frame positions must be earlier and ordered');
  const criteria = JSON.parse(/\n```json\n([\s\S]+)\n```$/u.exec(result)?.[1] ?? 'null');
  const item = { scenario, round: Number(round), current, prior, criteria };
  assert.equal(name, filename(item), 'Source and filename disagree');
  assert.equal(id + '.md', name, 'Heading and filename disagree');
  assert.deepEqual(criteria, acceptance(current.syntax), 'Criteria must follow from native syntax rather than a semantic projection');
  return item;
}

function currentInput(current) {
  const ids = new Set(current.syntax.map(wire => wire.id));
  let id = 'fixture.current';
  while (ids.has(id)) id += '.next';
  return [...current.syntax, { id, type: 'dialogue.current', attrs: {
    speaker: [current.speaker], position: [String(current.position)],
  } }];
}

function runCase(item) {
  const input = currentInput(item.current);
  const priorFrames = item.prior.map(frame => ({ ...frame, id: `fixed/${item.scenario}/m${frame.position}` }));
  const untouched = structuredClone({ input, priorFrames });
  const result = interpretSemanticGoals(input, { priorFrames });
  const control = interpretSemanticGoals(input);
  const audited = measure(input, result);
  const checked = {
    status: result.status,
    matrixClauses: result.roots.map(root => field(root, 'clause')).filter(Boolean).sort(),
    relationshipGroup: field(result.circuit.get(field(result.outcome, 'goal_group')), 'status') ?? null,
  };
  const { policy: declaredPolicy, structure, ...expected } = item.criteria;
  assert.equal(declaredPolicy, policy);
  // These input-first files retain the originally frozen matrix expectation;
  // the graph audit independently checks new composite anchors and group status.
  if (audited.composites) assert.deepEqual(checked.matrixClauses, expected.matrixClauses);
  else assert.deepEqual(checked, expected);
  assert.deepEqual(result.roots, control.roots, 'Context changed native root identities');
  assert.deepEqual(result.outcome, control.outcome, 'Context changed the native structural outcome');
  assert.deepEqual(result.participantSites, control.participantSites, 'Context changed which current ports needed evidence');
  const local = interpretation => interpretation.participantOptions.filter(option => field(option, 'source') === 'local');
  assert.deepEqual(control.participantOptions, local(control), 'Zero frames admitted a historical option');
  assert.deepEqual(local(result), local(control), 'Supplying history changed local options');
  const localPreferences = interpretation => interpretation.participantPreferences
    .filter(preference => field(preference, 'tier') === 'local_context');
  assert.deepEqual(localPreferences(result), localPreferences(control), 'Supplying history changed local preferences');
  verifyContext(result, input, priorFrames);
  assert.deepEqual({ input, priorFrames }, untouched, 'Input mutation');

  return { ...audited, structure, frames: priorFrames.length, sites: result.participantSites.length,
    historicalOptions: result.participantOptions.length - local(result).length, localOptions: local(result).length };
}

async function selectedCases() {
  const { loadNativeDialogues } = await import('../natural-dialogues/native-inputs.mjs');
  const { conversations } = await loadNativeDialogues();
  const source = conversations.filter(({ pool, id }) => pool === 'fixed'
    && !/^## Source\s*$/mu.test(readFileSync(new URL(id + '/chat.md', publicCases), 'utf8')));
  const strata = new Map();
  const sessions = new Map();
  const seen = new Set();
  const selected = [];
  const candidates = source.flatMap(({ id: scenario, rows }) => {
    const earlier = [];
    return rows.map(({ parse, position }, index) => {
      const current = { position, speaker: 'user', syntax: parseNative(parse.sop ?? '') };
      const criteria = acceptance(current.syntax);
      const prior = earlier.slice(-contextLimit);
      const round = index + 1;
      if (current.syntax.length) earlier.push(current);
      return { scenario, round, prior, current, criteria, stratum: criteria.structure + (prior.length ? '/context' : '/initial'),
        signature: signature(current.syntax), score: hash([policy, scenario, round]) };
    });
  }).sort((a, b) => a.score.localeCompare(b.score));
  function addBest(cases, prioritizeSession) {
    const fresh = cases.filter(item => !seen.has(item.signature));
    fresh.sort((a, b) => (prioritizeSession ? (sessions.get(a.scenario) ?? 0) - (sessions.get(b.scenario) ?? 0) : 0)
      || (strata.get(a.stratum) ?? 0) - (strata.get(b.stratum) ?? 0)
      || a.score.localeCompare(b.score));
    const [best] = fresh;
    if (!best) return;
    selected.push(best);
    seen.add(best.signature);
    sessions.set(best.scenario, (sessions.get(best.scenario) ?? 0) + 1);
    strata.set(best.stratum, (strata.get(best.stratum) ?? 0) + 1);
  }
  for (let pass = 0; pass < 3; pass++) {
    for (const { id } of source) addBest(candidates.filter(item => item.scenario === id), false);
  }
  while (selected.length < target) {
    const count = selected.length;
    addBest(candidates, true);
    assert.ok(selected.length > count, 'Insufficient distinct public fixed syntax readings');
  }
  assert.equal(sessions.size, source.length, 'Every repository-authored fixed conversation must be represented');
  return selected.sort((a, b) => filename(a).localeCompare(filename(b)));
}

async function main() {
  const [mode, ...extra] = process.argv.slice(2);
  assert.ok(!extra.length && [undefined, '--verify-source', '--write'].includes(mode), 'Usage: node cases.mjs [--verify-source | --write]');
  const expected = mode ? new Map((await selectedCases()).map(item => [filename(item), render(item)])) : undefined;
  if (mode === '--write') {
    mkdirSync(fixtureDir, { recursive: true });
    for (const [name, document] of expected) writeFileSync(new URL(name, fixtureDir), document);
  }
  const names = readdirSync(fixtureDir).filter(name => name.endsWith('.md')).sort();
  assert.equal(names.length, target, 'Unexpected number of Markdown cases');
  if (expected) assert.deepEqual(names, [...expected.keys()].sort(), 'Selected source cases differ from the Markdown inventory');
  const seen = new Set();
  const sessions = new Set();
  const receipt = { cases: 0, conversations: 0, withContext: 0, contextFrames: 0, withHistoricalOptions: 0, withLocalOptions: 0,
    participantSites: 0, historicalOptions: 0, localOptions: 0, roots: 0, compositeRoots: 0, statuses: {}, structures: {}, rootForms: { imperative: 0, interrogative: 0 } };
  const failures = [];
  for (const name of names) {
    try {
      const document = readFileSync(new URL(name, fixtureDir), 'utf8');
      if (expected) assert.equal(document === expected.get(name), true, 'Markdown differs from the fixed native snapshot selection');
      const item = readCase(name, document);
      const fingerprint = signature(item.current.syntax);
      assert.ok(!seen.has(fingerprint), 'Duplicate current native syntax');
      seen.add(fingerprint);
      const metrics = runCase(item);
      sessions.add(item.scenario);
      receipt.cases++;
      receipt.withContext += Number(metrics.frames > 0);
      receipt.contextFrames += metrics.frames;
      receipt.withHistoricalOptions += Number(metrics.historicalOptions > 0);
      receipt.withLocalOptions += Number(metrics.localOptions > 0);
      receipt.participantSites += metrics.sites;
      receipt.historicalOptions += metrics.historicalOptions;
      receipt.localOptions += metrics.localOptions;
      receipt.roots += metrics.roots;
      receipt.compositeRoots += metrics.composites;
      receipt.statuses[metrics.status] = (receipt.statuses[metrics.status] ?? 0) + 1;
      receipt.structures[metrics.structure] = (receipt.structures[metrics.structure] ?? 0) + 1;
      for (const form of Object.keys(receipt.rootForms)) receipt.rootForms[form] += metrics.families[form];
    } catch (error) {
      failures.push({ case: name, reason: error.message });
    }
  }
  receipt.conversations = sessions.size;
  console.log(JSON.stringify({ ...receipt, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
}

await main();
