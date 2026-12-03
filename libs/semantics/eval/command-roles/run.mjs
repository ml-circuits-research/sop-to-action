import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { projectCommandCandidates } from '../../src/command-candidate.mjs';
import { projectCommandRoles } from '../../src/command-roles.mjs';
import { loadNaturalDialogues } from '../natural-dialogues/inputs.mjs';
import { controlled, readEnglishInputs } from './controlled.mjs';
import { packetEntry, writePrivatePacket } from './private-packet.mjs';

const GOAL = 'sem.request_goal';
const FRAME = 'sem.command_frame_candidate';
const ROLE = 'sem.command_role_candidate';
const OPEN = 'sem.command_role_open';
const PREFERRED = 'sem.command_preferred_frame';
const CONTEXT = 'sem.command_role_context_option';
const published = new Set([GOAL, FRAME, ROLE, OPEN, PREFERRED, CONTEXT]);
const declarations = new Set([
  'sem.command_frame', 'sem.command_role_requirement', 'sem.command_head_class',
  'sem.command_context_policy', 'sem.command_frame_preference',
]);
const params = new Set(process.argv.slice(2));
assert.ok([...params].every(value => ['--controlled-only', '--private-evidence'].includes(value)));
assert.ok(!(params.has('--controlled-only') && params.has('--private-evidence')));
const sha = () => createHash('sha256');
const bytes = file => readFileSync(new URL(file, import.meta.url));
const hash = file => sha().update(bytes(file)).digest('hex');

function audit(conversation, current, candidates, options) {
  assert.equal(current.semantics.status, 'quiescent');
  const archive = conversation.readCircuit(current.semantics.id);
  assert.ok(archive);
  const input = Array.isArray(candidates) ? candidates : candidates.wires;
  const before = structuredClone(input);
  const inputIds = new Set(input.map(wire => wire.id));
  const typed = type => input.filter(wire => wire.type === type);
  const output = projectCommandRoles(candidates, options);
  assert.deepEqual(input, before, 'candidate stage remains unchanged');
  for (const wire of before) assert.deepEqual(output.get(wire.id), wire, 'source and candidate wires retained');
  const added = output.wires.filter(wire => !inputIds.has(wire.id));
  assert.ok(added.every(wire => published.has(wire.type) || declarations.has(wire.type)),
    'role projection adds only candidate evidence and authored declarations');
  const evidence = added.filter(wire => published.has(wire.type));
  const [candidate] = typed('sem.command_candidate');
  const goals = output.byType(GOAL);
  const frames = output.byType(FRAME);
  const roles = output.byType(ROLE);
  const open = output.byType(OPEN);
  const preferred = output.byType(PREFERRED);
  const context = output.byType(CONTEXT);
  const read = (owner, slot, type) => {
    const wire = output.get(field(owner, slot));
    assert.equal(wire?.type, type, slot + ' refers to the expected type');
    return wire;
  };
  const prefix = archive.id + '.';
  const savedWires = new Map(archive.wires.map(wire => [wire.id, wire]));
  const archived = wire => {
    assert.ok(wire);
    const saved = savedWires.get(prefix + wire.id) ?? savedWires.get(wire.id);
    assert.equal(saved?.type, wire.type, 'original evidence resolves in archive');
    const attrs = Object.fromEntries(Object.entries(saved.attrs).map(([key, values]) => [
      key, values.map(raw => raw.startsWith('$' + prefix) ? '$' + raw.slice(prefix.length + 1) : raw),
    ]));
    assert.deepEqual(attrs, wire.attrs);
    return wire;
  };
  const turn = candidate && archived(read(candidate, 'turn', 'turn.input'));
  const checkSpan = (owner, slot, lexicalSource, sourceField) => {
    const span = archived(read(owner, slot, 'turn.lexical_span'));
    const start = Number(field(span, 'start'));
    const end = Number(field(span, 'end'));
    assert.equal(field(span, 'turn'), turn.id);
    assert.equal(field(span, 'source'), lexicalSource.id);
    assert.equal(field(span, 'field'), sourceField);
    assert.ok(start >= 0 && end > start);
    assert.equal(field(turn, 'text').slice(start, end), field(span, 'text'));
  };

  assert.equal(goals.length, Number(Boolean(candidate)), 'every anchored command retains a request goal');
  const ports = typed('sem.command_port');
  const attachments = typed('sem.command_attachment');
  if (candidate) {
    const clause = archived(read(candidate, 'clause', 'syntax.clause'));
    checkSpan(candidate, 'verb_span', clause, 'verb');
    const [goal] = goals;
    assert.equal(field(goal, 'candidate'), candidate.id);
    assert.equal(field(goal, 'turn'), turn.id);
    assert.equal(field(goal, 'clause'), clause.id);
    const verbSpan = read(candidate, 'verb_span', 'turn.lexical_span');
    assert.equal(field(candidate, 'residual'), field(turn, 'text').slice(Number(field(verbSpan, 'end'))));
    for (const [slot, witnesses] of Object.entries({
      port: ports, attachment: attachments, frame: frames, role: roles,
      open_role: open, context, preference: preferred,
    })) {
      assert.deepEqual(attrValues(goal, slot).sort(), witnesses.map(wire => wire.id).sort(),
        'goal retains each available witness for ' + slot);
    }
  }
  if (frames.length) {
    assert.equal(field(candidate, 'form'), 'standalone');
    for (const frame of frames) {
      assert.equal(field(frame, 'candidate'), candidate.id);
      const declaration = read(frame, 'frame', 'sem.command_frame');
      assert.ok(attrValues(declaration, 'verb').map(verb => verb.toLowerCase()).includes(field(candidate, 'folded_verb')));
    }
  }
  const frameIds = new Set(frames.map(wire => field(wire, 'frame')));
  for (const wire of [...roles, ...open, ...preferred]) {
    assert.equal(field(wire, 'candidate'), candidate?.id);
    assert.ok(frameIds.has(field(wire, 'frame')));
  }
  for (const wire of [...roles, ...open]) {
    const requirement = read(wire, 'requirement', 'sem.command_role_requirement');
    assert.equal(field(wire, 'frame'), field(requirement, 'frame'));
    assert.equal(field(wire, 'role'), field(requirement, 'role'));
    const siblings = roles.filter(role => field(role, 'requirement') === requirement.id);
    if (wire.type === OPEN) {
      assert.equal(siblings.length, 0, 'an open requirement has no supported port');
      continue;
    }
    const port = read(wire, 'port', 'sem.command_port');
    assert.ok(inputIds.has(port.id));
    assert.equal(field(port, 'candidate'), candidate.id);
    assert.equal(field(port, 'role'), field(requirement, 'port_kind'));
    const nominal = archived(read(port, 'nominal', 'syntax.nominal'));
    checkSpan(port, 'head_span', nominal, 'head');
    if (field(requirement, 'head_class')) {
      const headClass = read(requirement, 'head_class', 'sem.command_head_class');
      const head = field(read(port, 'head_span', 'turn.lexical_span'), 'text').toLowerCase();
      assert.ok(attrValues(headClass, 'member').some(member => member.toLowerCase() === head));
    }
    if (field(port, 'role') === 'prepositional_object') {
      const relation = archived(read(port, 'relation', 'syntax.relation'));
      checkSpan(port, 'marker_span', relation, 'marker');
      assert.equal(field(relation, 'from'), field(candidate, 'clause'));
      assert.equal(field(relation, 'to'), nominal.id);
      const markers = attrValues(requirement, 'marker');
      assert.ok(!markers.length || markers.some(marker => marker.toLowerCase() === field(relation, 'marker').toLowerCase()));
    } else {
      assert.ok(attrValues(candidate, 'complement').includes(nominal.id));
    }
  }
  for (const wire of preferred) {
    const preference = read(wire, 'preference', 'sem.command_frame_preference');
    const attachment = read(wire, 'attachment', 'sem.command_attachment');
    assert.equal(field(attachment, 'kind'), 'preference');
    assert.equal(field(attachment, 'candidate'), candidate.id);
    assert.equal(field(preference, 'frame'), field(wire, 'frame'));
    assert.equal(field(preference, 'attachment'), attachment.id);
  }
  for (const wire of context) {
    const assignment = read(wire, 'assignment', ROLE);
    const policy = read(wire, 'policy', 'sem.command_context_policy');
    assert.equal(field(policy, 'requirement'), field(assignment, 'requirement'));
    const mention = archived(read(wire, 'mention', 'sem.mention'));
    const port = read(assignment, 'port', 'sem.command_port');
    assert.equal(field(mention, 'span'), field(port, 'head_span'));
    const sourceType = {
      artifact: 'session.artifact', focus: 'session.focus', topic: 'dialogue.history_topic',
    }[field(policy, 'source')];
    const source = archived(read(wire, 'source', sourceType));
    if (sourceType === 'dialogue.history_topic') {
      const witness = archived(read(wire, 'witness', 'dialogue.circuit'));
      assert.equal(field(source, 'circuit'), witness.id);
      assert.ok(conversation.readCircuit(witness.id));
    } else {
      const witness = archived(read(wire, 'witness', 'ground.session_member_available'));
      assert.equal(field(witness, 'member'), source.id);
      assert.ok(Number(field(witness, 'source_turn')) < Number(field(witness, 'current_turn')));
    }
  }
  return { candidate, ports, output, evidence, goals, frames, roles, open, preferred, context };
}

function runControlled(runtime) {
  const digest = sha();
  const families = {};
  for (const entry of controlled) {
    const conversation = runtime.createConversation('command-role-control/' + entry.id);
    if (entry.context) conversation.turn(entry.context);
    const current = conversation.turn(entry.request);
    const candidates = projectCommandCandidates(current.semantics.wires);
    const { candidate, output, evidence, frames, roles, open, preferred, context } =
      audit(conversation, current, candidates, { catalog: entry.catalog });
    const expectedForm = {
      'Missing current syntax': undefined, Negation: undefined, 'Opaque payload': 'opaque_tail',
    };
    assert.equal(field(candidate, 'form'), Object.hasOwn(expectedForm, entry.family) ?
      expectedForm[entry.family] : 'standalone', entry.id);
    assert.deepEqual(frames.map(wire => field(wire, 'frame')).sort(), entry.expected.frames, entry.id);
    const expectedRoles = Object.entries(entry.expected.roles).flatMap(([role, ports]) =>
      [ports].flat().map(port => role + '/' + port)).sort();
    const actualRoles = roles.map(wire => field(wire, 'role') + '/' +
      field(output.get(field(wire, 'port')), 'nominal')).sort();
    assert.deepEqual(actualRoles, expectedRoles, entry.id);
    assert.deepEqual(open.map(wire => field(wire, 'role')).sort(), [...entry.expected.open].sort(), entry.id);
    assert.equal(preferred.length + context.length, 0, entry.id);
    digest.update(entry.id + '\0' + formatSop(evidence) + '\0');
    families[entry.family] = (families[entry.family] ?? 0) + 1;
  }
  return {
    cases: controlled.length, passing: controlled.length, families, projectionDigest: digest.digest('hex'),
    sourceDigest: hash('./controlled.md'), readingsAndExpectationsDigest: hash('./controlled.mjs'),
  };
}

function runInterventions(runtime) {
  const examples = readEnglishInputs('./interventions.md');
  const reading = (text, lines) => ({
    text, parse: { sop: lines.join('\n'), status: 'parsed', candidateCount: 1 },
  });

  const conversation = runtime.createConversation('command-role-control/preference');
  const current = conversation.turn(reading(examples.get('Optional preference').request, [
    '@command syntax.clause form=imperative verb="Route" complement=$item modifier="if possible"',
    '@item syntax.nominal head="package" dependent="the"',
    '@marker.instrument syntax.relation from=$command to=$instrument marker="with"',
    '@instrument syntax.nominal head="scanner" dependent="the"',
  ]));
  const span = current.semantics.wires.find(wire =>
    wire.type === 'turn.lexical_span' && field(wire, 'field') === 'modifier');
  assert.ok(span);
  const annotations = parseSop(['preference', 'constraint'].map(kind =>
    '@fixture.' + kind + ' sem.command_annotation turn=$turn.input clause=$command span=$' + span.id + ' kind=' + kind,
  ).join('\n'));
  const candidates = projectCommandCandidates([...current.semantics.wires, ...annotations]);
  const [candidate] = candidates.byType('sem.command_candidate');
  const attachments = candidates.byType('sem.command_attachment');
  assert.deepEqual(attachments.map(wire => field(wire, 'kind')).sort(), ['constraint', 'preference']);
  const catalog = parseSop([
    '@fixture.ordinary sem.command_frame verb="route"',
    '@fixture.ordinary.theme sem.command_role_requirement frame=$fixture.ordinary role=theme port_kind=direct_complement',
    '@fixture.alternate sem.command_frame verb="route"',
    '@fixture.alternate.theme sem.command_role_requirement frame=$fixture.alternate role=theme port_kind=direct_complement',
    '@fixture.alternate.destination sem.command_role_requirement frame=$fixture.alternate role=destination port_kind=prepositional_object marker="to"',
  ].join('\n'));
  const preference = (frame, kind) => parseSop('@fixture.choice sem.command_frame_preference candidate=$' + candidate.id +
    ' frame=$fixture.' + frame + ' attachment=$' + attachments.find(wire => field(wire, 'kind') === kind).id);
  const baseline = audit(conversation, current, candidates, { catalog });
  assert.deepEqual(baseline.frames.map(wire => field(wire, 'frame')).sort(), ['fixture.alternate', 'fixture.ordinary']);
  assert.equal(baseline.roles.length, 2);
  assert.equal(baseline.open.length, 1);
  assert.equal(baseline.preferred.length, 0);
  const eligible = audit(conversation, current, candidates, { catalog, preference: preference('alternate', 'preference') });
  assert.deepEqual(eligible.preferred.map(wire => field(wire, 'frame')), ['fixture.alternate']);
  assert.deepEqual(eligible.frames, baseline.frames);
  assert.deepEqual(eligible.roles, baseline.roles);
  assert.deepEqual(eligible.open, baseline.open);
  const invalid = audit(conversation, current, candidates, { catalog, preference: preference('alternate', 'constraint') });
  assert.deepEqual(invalid.evidence, baseline.evidence);
  const unrelatedCapability = parseSop('@fixture.unrelated plan.answer_capability kind=$answer.kind.number profile=$answer.profile.lookup');
  const withCapability = audit(conversation, current, [...candidates.wires, ...unrelatedCapability], { catalog });
  assert.deepEqual(withCapability.evidence, baseline.evidence);

  const scoped = examples.get('Context scope');
  const prior = reading(scoped.context, [
    '@wh syntax.nominal head="What"',
    '@query syntax.clause form=interrogative verb="is" subject=$scanner complement=$wh',
    '@scanner syntax.nominal head="scanner" dependent="the"',
  ]);
  const request = reading(scoped.request, [
    '@command syntax.clause form=imperative verb="Find" complement=$it',
    '@it syntax.nominal head="it"',
  ]);
  const focus = parseSop('@verified session.focus turn=1 kind=description relation=description entity="probe" result_id="fixture"');
  const boundary = parseSop('@barrier session.history_boundary turn=1 source_id="fixture"');
  function inspect(scope, options, expected) {
    const dialogue = runtime.createConversation('command-role-context/' + scope);
    dialogue.turn(prior);
    const turn = dialogue.turn({ ...request, ...options });
    const result = audit(dialogue, turn, projectCommandCandidates(turn.semantics.wires));
    assert.deepEqual(result.context.map(wire =>
      field(result.output.get(field(wire, 'policy')), 'source')).sort(), expected);
    assert.deepEqual(result.roles.map(wire => field(wire, 'role')), ['theme']);
    return result;
  }
  const scopedResults = [
    inspect('all', { focus }, ['focus', 'topic']),
    inspect('assistant', { history: 'assistant', focus }, ['focus']),
    inspect('barrier', { focus: [...focus, ...boundary] }, []),
  ];
  assert.deepEqual(scopedResults[0].roles, scopedResults[1].roles);
  assert.deepEqual(scopedResults[0].roles, scopedResults[2].roles);
  return {
    variantsChecked: 7, sourceDigest: hash('./interventions.md'),
    candidateFramesWithAndWithoutPreference: baseline.frames.length,
    exactQualifierAttachments: attachments.length, eligiblePreferenceTags: eligible.preferred.length,
    constraintAsPreferenceTags: invalid.preferred.length, unrelatedCapabilityChangedGoal: false,
    eligibleContextOptions: scopedResults.map(result => result.context.length),
  };
}

function counts() {
  return {
    conversations: 0, turns: 0, candidateTurns: 0, goalTurns: 0, goalsWithoutFrames: 0,
    opaqueGoals: 0, goalFollowUps: 0, frameTurns: 0, frameFollowUps: 0,
    frameHypotheses: 0, roleHypotheses: 0, openRequirements: 0, ambiguousRequirements: 0,
    roleTurns: 0, openRequirementTurns: 0, ambiguousRequirementTurns: 0,
    preferredFrames: 0, contextOptions: 0, byFrame: {},
  };
}

function record(counter, index, result) {
  counter.turns++;
  if (result.candidate) counter.candidateTurns++;
  if (result.goals.length) {
    counter.goalTurns++;
    if (!result.frames.length) counter.goalsWithoutFrames++;
    if (field(result.candidate, 'form') === 'opaque_tail') counter.opaqueGoals++;
    if (index > 0) counter.goalFollowUps++;
  }
  if (result.frames.length) {
    counter.frameTurns++;
    if (index > 0) counter.frameFollowUps++;
  }
  counter.frameHypotheses += result.frames.length;
  counter.roleHypotheses += result.roles.length;
  if (result.roles.length) counter.roleTurns++;
  if (result.open.length) counter.openRequirementTurns++;
  counter.openRequirements += result.open.length;
  counter.preferredFrames += result.preferred.length;
  counter.contextOptions += result.context.length;
  const byRequirement = new Map();
  for (const wire of result.roles) {
    const requirement = field(wire, 'requirement');
    byRequirement.set(requirement, (byRequirement.get(requirement) ?? 0) + 1);
  }
  const ambiguities = [...byRequirement.values()].filter(value => value > 1).length;
  counter.ambiguousRequirements += ambiguities;
  if (ambiguities) counter.ambiguousRequirementTurns++;
  for (const wire of result.frames) {
    const frame = field(wire, 'frame');
    counter.byFrame[frame] = (counter.byFrame[frame] ?? 0) + 1;
  }
}

async function runNatural(runtime) {
  const { conversations } = await loadNaturalDialogues();
  const totals = counts();
  const byPool = {};
  const digest = sha();
  const eligible = [];
  for (const { key, pool, rows } of conversations) {
    const conversation = runtime.createConversation(key);
    const bucket = byPool[pool] ??= counts();
    totals.conversations++;
    bucket.conversations++;
    for (const [index, row] of rows.entries()) {
      try {
        const current = conversation.turn(row);
        const candidates = projectCommandCandidates(current.semantics.wires);
        const result = audit(conversation, current, candidates);
        digest.update(key + '\0' + (index + 1) + '\0' + formatSop(result.evidence) + '\0');
        if (params.has('--private-evidence') && result.goals.length) {
          const entry = packetEntry({ key, turnNumber: index + 1, text: row.text, ...result });
          if (entry) eligible.push(entry);
        }
        record(totals, index, result);
        record(bucket, index, result);
      } catch {
        throw new Error('Portable role replay failed structural verification at ordinal ' + (totals.turns + 1));
      }
    }
  }
  assert.equal(totals.conversations, 631);
  assert.equal(totals.turns, 1358);
  assert.equal(totals.goalTurns, totals.candidateTurns);
  const [compressedDigest, unpackedDigest] = bytes('../natural-dialogues/inputs.sha256').toString('utf8').trim().split('\n');
  return {
    compressedDigest, unpackedDigest, projectionDigest: digest.digest('hex'), totals, byPool,
    newPlanningOrExecutionWires: 0,
    ...(params.has('--private-evidence') ? { privateReview: writePrivatePacket(eligible) } : {}),
  };
}

const runtime = createDialogueSemantics({ knowledgeStore: null });
try {
  const report = {
    commandCandidateRulesDigest: hash('../../../../knowledge/stages/command-candidate/rules.sop'),
    commandRoleRulesDigest: hash('../../../../knowledge/stages/command-roles/rules.sop'),
    commandRoleCatalogDigest: hash('../../../../knowledge/stages/command-roles/catalog.sop'),
    contextRulesDigest: hash('../../../../knowledge/stages/command-roles/context.sop'),
    contextPolicyDigest: hash('../../../../knowledge/stages/command-roles/context-policy.sop'),
    controlled: runControlled(runtime),
    interventions: runInterventions(runtime),
  };
  if (!params.has('--controlled-only')) report.natural = await runNatural(runtime);
  console.log(JSON.stringify(report, null, 2));
} finally {
  runtime.close();
}
