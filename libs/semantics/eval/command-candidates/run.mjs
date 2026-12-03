import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { projectCommandCandidates } from '../../src/command-candidate.mjs';
import { loadNaturalDialogues } from '../natural-dialogues/inputs.mjs';
import { controlled } from './controlled.mjs';
import { packetEntry, writePrivatePacket } from './private-packet.mjs';

const candidateType = 'sem.command_candidate';
const portType = 'sem.command_port';
const attachmentType = 'sem.command_attachment';
const hash = value => createHash('sha256').update(value).digest('hex');
const bytes = file => readFileSync(new URL(file, import.meta.url));
const [portablePackDigest, portableContentDigest] = bytes('../natural-dialogues/inputs.sha256').toString('utf8').trim().split('\n');
const projectionRulesDigest = hash(bytes('../../../../knowledge/stages/command-candidate/rules.sop'));
const modes = new Set(process.argv.slice(2));
assert.ok([...modes].every(value => ['--controlled-only', '--private-evidence'].includes(value)));

function checkProjection(conversation, current, text, annotations = []) {
  const { semantics } = current;
  const input = [...semantics.wires, ...annotations];
  const pristine = structuredClone(input);
  const circuit = projectCommandCandidates(input);
  assert.deepEqual(input, pristine, 'projection preserves its input');
  for (const wire of input) assert.deepEqual(circuit.get(wire.id), wire, 'projection preserves every committed semantic wire');

  const prior = new Set(input.map(wire => wire.id));
  const added = circuit.wires.filter(wire => !prior.has(wire.id));
  assert.ok(added.every(wire => [candidateType, portType, attachmentType].includes(wire.type)), 'projection adds only analysis candidates and typed ports');
  const candidates = circuit.byType(candidateType);
  const ports = circuit.byType(portType);
  const attachments = circuit.byType(attachmentType);
  assert.ok(candidates.length <= 1, 'at most one current-clause candidate');
  assert.ok([...candidates, ...ports, ...attachments].every(wire => !prior.has(wire.id)), 'projection is outside committed stage');
  const [candidate] = candidates;
  if (!candidate) {
    assert.equal(ports.length + attachments.length, 0, 'all projected references require a current candidate');
    return { circuit, added, ports, attachments };
  }

  function read(id, type) {
    assert.ok(prior.has(id), 'source reference points into the committed current semantic circuit');
    const wire = circuit.get(id);
    assert.equal(wire?.type, type);
    const archived = conversation.resolve(semantics.id + '.' + id);
    assert.equal(archived?.type, type, 'proof is resolvable through the conversation archive');
    return wire;
  }
  const turn = read(field(candidate, 'turn'), 'turn.input');
  const clause = read(field(candidate, 'clause'), 'syntax.clause');
  assert.equal(field(current.message, 'speaker'), 'user');
  assert.equal(field(current.message, 'text'), text);
  assert.equal(field(turn, 'text'), text);
  assert.equal(field(candidate, 'text'), text);
  assert.equal(field(clause, 'form'), 'imperative');
  assert.equal(semantics.wires.filter(wire => wire.type === 'syntax.clause').length, 1, 'candidate has a sole current clause');
  function span(slot, source, sourceField, owner = candidate) {
    const lexical = read(field(owner, slot), 'turn.lexical_span');
    const start = Number(field(lexical, 'start'));
    const end = Number(field(lexical, 'end'));
    assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= text.length);
    assert.equal(field(lexical, 'turn'), turn.id);
    assert.equal(field(lexical, 'source'), source.id);
    assert.equal(field(lexical, 'field'), sourceField);
    const actual = field(lexical, 'text');
    assert.equal(text.slice(start, end), actual, 'exact current source occurrence');
    return { start, end, actual };
  }

  const verb = span('verb_span', clause, 'verb');
  assert.equal(field(candidate, 'verb'), verb.actual);
  assert.equal(field(clause, 'verb').toLowerCase(), verb.actual.toLowerCase());
  assert.equal(field(candidate, 'folded_verb'), field(clause, 'verb').toLowerCase());
  assert.equal(field(candidate, 'residual'), text.slice(verb.end), 'complete uninterpreted raw tail');
  const complements = attrValues(clause, 'complement');
  const form = field(candidate, 'form');
  assert.ok(['standalone', 'opaque_tail'].includes(form));
  if (form === 'opaque_tail') {
    assert.deepEqual(attrValues(candidate, 'complement'), []);
    assert.equal(ports.length + attachments.length, 0, 'opaque text licenses no ports or attachments');
  } else {
    assert.deepEqual(attrValues(candidate, 'complement'), complements, 'governed syntax complement inventory in its original order');
  }

  for (const port of ports) {
    assert.equal(field(port, 'candidate'), candidate.id);
    const nominal = read(field(port, 'nominal'), 'syntax.nominal');
    const head = span('head_span', nominal, 'head', port);
    assert.ok(verb.end <= head.start);
    assert.equal(Number(field(port, 'position')), head.start);
    assert.ok(attrValues(nominal, 'head').some(value => value.toLowerCase() === head.actual.toLowerCase()));
    const role = field(port, 'role');
    if (role === 'direct_complement') {
      assert.ok(complements.includes(nominal.id), 'direct nominal is governed by this clause');
      continue;
    }
    assert.equal(role, 'prepositional_object');
    const relation = read(field(port, 'relation'), 'syntax.relation');
    const marker = span('marker_span', relation, 'marker', port);
    assert.equal(field(relation, 'from'), clause.id);
    assert.equal(field(relation, 'to'), nominal.id);
    assert.equal(field(relation, 'marker').toLowerCase(), marker.actual.toLowerCase());
    assert.ok(verb.end <= marker.start && marker.end <= head.start, 'preposition occurs between verb and its nominal');
  }
  for (const attachment of attachments) {
    assert.equal(field(attachment, 'candidate'), candidate.id);
    const annotation = annotations.find(wire => wire.id === field(attachment, 'annotation'));
    assert.ok(annotation);
    assert.equal(field(annotation, 'turn'), turn.id);
    assert.equal(field(annotation, 'clause'), clause.id);
    assert.equal(field(annotation, 'span'), field(attachment, 'span'));
    assert.equal(field(annotation, 'kind'), field(attachment, 'kind'));
    const lexical = read(field(attachment, 'span'), 'turn.lexical_span');
    assert.equal(field(lexical, 'turn'), turn.id);
    assert.equal(text.slice(Number(field(lexical, 'start')), Number(field(lexical, 'end'))), field(lexical, 'text'));
  }
  return { circuit, candidate, added, ports, attachments };
}

function reading(text, lines) {
  const sop = lines.join('\n');
  return { text, parse: { sop, status: sop ? 'parsed' : 'no_parse', candidateCount: Number(Boolean(sop)) } };
}

function runControlled(runtime) {
  const digest = createHash('sha256');
  let offered = 0;
  let withheld = 0;
  let portCount = 0;
  for (const entry of controlled) {
    const conversation = runtime.createConversation('controlled-command/' + entry.id);
    const current = conversation.turn(reading(entry.text, entry.lines));
    const projection = checkProjection(conversation, current, entry.text);
    assert.equal(Boolean(projection.candidate), !entry.withheld, entry.id);
    if (projection.candidate) assert.equal(field(projection.candidate, 'form'), entry.form ?? 'standalone', entry.id);
    assert.deepEqual(
      projection.ports.map(wire => [field(wire, 'role'), field(wire, 'nominal')]).sort(),
      [...entry.ports].sort(),
      entry.id,
    );
    digest.update(formatSop(projection.added) + '\0');
    if (projection.candidate) offered++;
    else withheld++;
    portCount += projection.ports.length;
  }
  const annotated = controlled.find(entry => entry.id === 'unfamiliar-calibration-residual');
  const conversation = runtime.createConversation('controlled-command/qualifier-attachment');
  const current = conversation.turn(reading(annotated.text, annotated.lines));
  const lexical = current.semantics.wires.find(wire => wire.type === 'turn.lexical_span' && field(wire, 'field') === 'modifier');
  assert.ok(lexical);
  const observation = parseSop('@preference sem.command_annotation turn=$turn.input clause=$command span=$' + lexical.id +
    ' kind=preference');
  const otherClauseSpan = current.semantics.wires.find(wire => wire.type === 'turn.lexical_span' &&
    field(wire, 'source') === 'command' && field(wire, 'field') === 'verb');
  const invalid = parseSop('@verb.annotation sem.command_annotation turn=$turn.input clause=$command span=$' +
    otherClauseSpan.id + ' kind=constraint');
  const qualified = checkProjection(conversation, current, annotated.text, [...observation, ...invalid]);
  assert.deepEqual(qualified.attachments.map(wire => field(wire, 'annotation')), ['preference']);
  digest.update(formatSop(qualified.added) + '\0');
  return {
    cases: controlled.length, candidateTurns: offered, withheld,
    ports: portCount, exactQualifierAttachments: 1, ineligibleQualifierAttachments: 1, inputsDigest: hash(bytes('./controlled.mjs')), projectionDigest: digest.digest('hex'),
  };
}

function newBucket() {
  return {
    conversations: 0, turns: 0, followUps: 0, committedTurns: 0, candidateTurns: 0, candidateFollowUps: 0,
    missingSyntax: 0, withoutImperative: 0, imperativeWithoutCandidate: 0, alignmentChecked: 0,
    candidatesWithoutPorts: 0, candidateForms: { standalone: 0, opaque_tail: 0 }, ports: { direct_complement: 0, prepositional_object: 0 },
    verbSurfaces: new Set(), foldedVerbSpellings: new Set(), syntaxVerbLemmas: new Set(),
  };
}

function record(bucket, index, parse, current, { candidate, ports }) {
  bucket.turns++;
  if (index) bucket.followUps++;
  bucket.committedTurns++;
  if (!parse.sop) bucket.missingSyntax++;
  else if (candidate) {
    bucket.candidateTurns++;
    if (index) bucket.candidateFollowUps++;
    bucket.alignmentChecked++;
    bucket.candidateForms[field(candidate, 'form')]++;
    if (!ports.length) bucket.candidatesWithoutPorts++;
    bucket.verbSurfaces.add(field(candidate, 'verb'));
    bucket.foldedVerbSpellings.add(field(candidate, 'folded_verb'));
    for (const port of ports) bucket.ports[field(port, 'role')]++;
    // The portable syntax schema currently contains a surface verb field.
    // Count separate lemma values only if the committed syntax actually has one.
    const clause = current.semantics.wires.find(wire => wire.id === field(candidate, 'clause'));
    const lemma = field(clause, 'lemma');
    if (lemma) bucket.syntaxVerbLemmas.add(lemma);
  } else if (current.semantics.wires.some(wire => wire.type === 'syntax.clause' && field(wire, 'form') === 'imperative')) {
    bucket.imperativeWithoutCandidate++;
  } else {
    bucket.withoutImperative++;
  }
}

const counts = bucket => Object.fromEntries(Object.entries(bucket)
  .map(([key, value]) => [key, value instanceof Set ? value.size : value]));

async function runNatural(runtime) {
  const { conversations } = await loadNaturalDialogues();
  const totals = newBucket();
  const pools = {};
  const selectedCohorts = {};
  const digest = createHash('sha256');
  const eligible = [];
  for (const { key, pool, rows, cohorts } of conversations) {
    const bucket = pools[pool] ??= newBucket();
    const selectedCohort = selectedCohorts[cohorts[0]] ??= newBucket();
    const buckets = [totals, bucket, selectedCohort];
    const conversation = runtime.createConversation(key);
    for (const counter of buckets) counter.conversations++;
    for (const [index, row] of rows.entries()) {
      try {
        const current = conversation.turn(row);
        assert.equal(current.semantics.status, 'quiescent');
        assert.ok(conversation.readCircuit(current.semantics.id), 'current semantic circuit was committed');
        const parts = checkProjection(conversation, current, row.text);
        assert.ok(row.parse.sop || !parts.candidate, 'empty syntax cannot authorize a command candidate');
        for (const counter of buckets) record(counter, index, row.parse, current, parts);
        digest.update(key + '\0' + (index + 1) + '\0' + formatSop(parts.added) + '\0');
        if (modes.has('--private-evidence') && parts.candidate) {
          const entry = packetEntry({ key, turnNumber: index + 1, text: row.text, ...parts });
          if (entry) eligible.push(entry);
        }
      } catch {
        // Natural texts never escape via assertion messages or stack traces.
        throw new Error('Portable replay failed structural verification at ordinal ' + (totals.turns + 1));
      }
    }
  }
  assert.equal(totals.conversations, 631);
  assert.equal(totals.turns, 1358);
  assert.equal(totals.committedTurns, totals.turns);
  assert.equal(totals.candidateTurns + totals.missingSyntax + totals.withoutImperative + totals.imperativeWithoutCandidate,
    totals.turns, 'coverage partitions all recorded turns');
  return {
    portablePackDigest, portableContentDigest, projectionDigest: digest.digest('hex'),
    totals: counts(totals),
    byPool: Object.fromEntries(Object.entries(pools).map(([key, bucket]) => [key, counts(bucket)])),
    bySelectedReplayCohort: Object.fromEntries(Object.entries(selectedCohorts).map(([key, bucket]) => [key, counts(bucket)])),
    newPlanOrActionWires: 0,
    ...(modes.has('--private-evidence') ? { privateReview: writePrivatePacket(eligible) } : {}),
  };
}

// Command projection accepts only a committed semantic circuit. Null makes the
// existing unrelated relation lookup portable and keeps this replay offline.
const runtime = createDialogueSemantics({ knowledgeStore: null });
try {
  const report = { projectionRulesDigest, controlled: runControlled(runtime) };
  if (!modes.has('--controlled-only')) report.natural = await runNatural(runtime);
  console.log(JSON.stringify(report, null, 2));
} finally {
  runtime.close();
}
