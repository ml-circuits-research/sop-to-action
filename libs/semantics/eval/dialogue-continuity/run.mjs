import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { digest } from '../../../../eval/external/sample.mjs';
import { attrValues } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { loadNaturalDialogues } from '../natural-dialogues/inputs.mjs';
import { checkContext, field, inspect, of, ordered } from './check.mjs';
import { eligibleForPacket, toPacketEntry, writePacket } from './packet.mjs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const frozen = read('./controlled.json');
const controlledDigest = digest(frozen);
assert.equal(controlledDigest, read('./controlled.sha256').split(' ')[0]);
const modes = new Set(process.argv.slice(2));
assert.ok([...modes].every(mode => ['--controlled-only', '--private-evidence', '--original-wildchat', '--baseline'].includes(mode)));
const controlledRuntime = createDialogueSemantics({ extendedRoles: false });
const measure = ({ candidates, contextual, states }) => ({
  localCandidates: ordered(candidates.filter(wire => field(wire, 'origin') !== 'dialogue_topic')
    .map(wire => [field(wire, 'origin'), field(wire, 'entity'), field(wire, 'mention')])),
  contextual: ordered(contextual),
  states: ordered(states.map(wire => [field(wire, 'mention'), field(wire, 'status')])),
});
const stageNames = ['source_analysis', 'syntax_to_semantics'];
const independentWires = result => result.semantics.outputs.filter(wire => wire.type.startsWith('sem.'));
function checkAblation(result, ablation) {
  assert.deepEqual(result.source.wires, ablation.source.wires, 'same current syntax and source analysis');
  const withoutPrefix = ({ semantics, context }) => {
    const prefixIds = new Set(context.map(wire => wire.id));
    const entry = semantics.initial.find(wire => wire.id === 'stage.syntax_to_semantics.entry');
    assert.ok([...prefixIds].every(id => attrValues(entry, 'input').includes(id)), 'stage entry references prefix wires');
    return { input: semantics.initial.filter(wire => !prefixIds.has(wire.id) && wire.id !== entry.id),
      entryInputs: attrValues(entry, 'input').filter(id => !prefixIds.has(id)) };
  };
  assert.deepEqual(withoutPrefix(result), withoutPrefix(ablation), 'ablation changes only prefix wires at semantic boundary');
}
const count = (map, key) => { map[key] = (map[key] ?? 0) + 1; };
const controlled = { cases: 0, passed: 0, failed: [], changedAgainstNoHistory: 0, speaker: {} };
for (const example of JSON.parse(frozen)) {
  controlled.cases++;
  try {
    const conversation = controlledRuntime.createConversation(example.id);
    const earlier = [];
    for (const row of example.prefix) {
      const result = conversation.turn(row);
      assert.ok(result.stages.every(stage => stage.status === 'quiescent'));
      earlier.push(result.message, ...(result.assistant ? [result.assistant] : []));
    }
    const result = conversation.turn({ ...example.current, history: example.history });
    assert.ok(result.stages.every(stage => stage.status === 'quiescent'));
    checkContext(result, earlier, example.history);
    const observed = inspect(result, conversation);
    assert.equal(observed.mentions.length, 1, 'possessive mention present');
    assert.equal(field(observed.mentions[0], 'token'), 'its');
    assert.deepEqual(ordered(observed.contextual.map(({ entity, speaker, round }) => [entity, speaker, round])), ordered(example.expected));
    const control = controlledRuntime.createConversation(example.id);
    for (const row of example.prefix) control.turn(row);
    const ablated = control.turn({ ...example.current, history: 'none' });
    checkContext(ablated, earlier, 'none');
    checkAblation(result, ablated);
    const bare = inspect(ablated, control);
    assert.equal(bare.contextual.length, 0);
    assert.equal(field(bare.states[0], 'status'), 'no_candidate');
    if (example.expected.length) {
      assert.notDeepEqual(measure(observed), measure(bare));
      controlled.changedAgainstNoHistory++;
    } else assert.deepEqual(measure(observed), measure(bare));
    for (const { speaker } of observed.contextual) count(controlled.speaker, speaker);
    controlled.passed++;
  } catch (error) {
    controlled.failed.push({ case: example.id, error: error.message });
  }
}
if (controlled.failed.length) process.exitCode = 1;
if (modes.has('--controlled-only')) {
  console.log(JSON.stringify({ controlledDigest, controlled }, null, 2));
} else await runNatural();

async function runNatural() {
  const extendedRoles = !modes.has('--baseline');
  const runtime = createDialogueSemantics({ extendedRoles });
  const original = modes.has('--original-wildchat')
    ? await (await import('../natural-dialogues/original-wildchat.mjs')).loadOriginalWildChatDialogues()
    : null;
  const { conversations, bindings } = original ?? await loadNaturalDialogues();
  const natural = {
    conversations: conversations.length, singleton: 0, multiTurn: 0, userTurns: 0, openings: 0, followUps: 0,
    followUpsWithPrefix: 0, followUpsWithBothSpeakers: 0, followUpsWithBothSpeakerTexts: 0, prefixMessages: {}, prefixCircuits: {},
    sourceStageStatus: {}, semanticStageStatus: {}, syntaxPresent: 0, statuses: {}, independentOutput: {},
    historyCandidateTurns: 0, historyCandidates: 0, historyCandidateSpeakers: {}, mandatoryBindings: 0,
    ablated: 0, variedSemanticOutput: 0, verifiedContextInfluence: 0, mechanicalFailures: [], unscored: 0,
    sourceFidelityChecks: { mention: 0, nominalPhrase: 0, suppliedDirective: 0, answerObligation: 0, historyCandidate: 0 },
    followUpStatuses: {},
    relationEvidence: { committedTurns: 0, roleTurns: 0, demandTurns: 0, resultTurns: 0, statusTurns: { assumed: 0 } },
  };
  const privateEvidence = [];
  for (const { key, pool, rows } of conversations) {
    natural[rows.length === 1 ? 'singleton' : 'multiTurn']++;
    const conversation = runtime.createConversation(key);
    const control = runtime.createConversation(key);
    const earlier = [];
    for (const [index, row] of rows.entries()) {
      natural.userTurns++;
      natural[index ? 'followUps' : 'openings']++;
      try {
        const result = conversation.turn(row);
        const relation = natural.relationEvidence;
        const published = result.semantics.outputs;
        relation.committedTurns++;
        if (of(published, 'relation.role').length) relation.roleTurns++;
        if (of(published, 'relation.demand').length) relation.demandTurns++;
        const statuses = new Set(of(published, 'relation.result').map(wire => field(wire, 'status')));
        if (statuses.size) relation.resultTurns++;
        for (const status of statuses) count(relation.statusTurns, status);

        const ablation = control.turn({ ...row, history: 'none' });
        const prefix = checkContext(result, earlier);
        checkContext(ablation, earlier, 'none');
        assert.deepEqual(result.stages.map(stage => stage.name), stageNames);
        assert.deepEqual(ablation.stages.map(stage => stage.name), stageNames);
        checkAblation(result, ablation);
        const userMessage = result.message;
        assert.equal(field(userMessage, 'text'), row.text);
        assert.equal(field(userMessage, 'speaker'), 'user');
        assert.equal(field(userMessage, 'round'), String(index + 1));
        if (row.assistant !== null) {
          assert.equal(field(result.assistant, 'text'), row.assistant);
          assert.equal(field(result.assistant, 'speaker'), 'assistant');
          assert.equal(field(result.assistant, 'evidence'), 'literal');
        } else assert.equal(field(result.assistant, 'text'), undefined);
        earlier.push(userMessage, ...(result.assistant ? [result.assistant] : []));
        if (index && prefix.messages.length) natural.followUpsWithPrefix++;
        if (index && new Set(prefix.messages.map(wire => field(wire, 'speaker'))).size === 2) natural.followUpsWithBothSpeakers++;
        if (index && new Set(prefix.messages.filter(wire => field(wire, 'text')).map(wire => field(wire, 'speaker'))).size === 2) natural.followUpsWithBothSpeakerTexts++;
        for (const message of prefix.messages) count(natural.prefixMessages, field(message, 'speaker'));
        for (const circuit of prefix.circuits) count(natural.prefixCircuits, field(circuit, 'stage'));
        count(natural.sourceStageStatus, result.source.status);
        count(natural.semanticStageStatus, result.semantics.status);
        if (row.parse.sop) natural.syntaxPresent++;
        if (index) natural.ablated++;
        natural.mandatoryBindings += of(result.semantics.outputs, 'sem.reference').length;
        const outputs = independentWires(result);
        for (const type of new Set(outputs.map(wire => wire.type))) count(natural.independentOutput, type);
        if (result.stages.some(stage => stage.status !== 'quiescent') ||
            ablation.stages.some(stage => stage.status !== 'quiescent')) {
          count(natural.statuses, 'stage_interrupted');
          if (index) count(natural.followUpStatuses, 'stage_interrupted');
          continue;
        }
        const inspected = inspect(result, conversation);
        const baseline = inspect(ablation, control);
        assert.equal(baseline.contextual.length, 0, 'no history-derived candidates without prefix');
        assert.deepEqual(measure(inspected).localCandidates, measure(baseline).localCandidates, 'no change to locally licensed candidates');
        const bucket = !row.parse.sop ? 'missing_current_syntax'
          : !outputs.length ? 'no_independent_semantic_output'
          : inspected.contextual.length ? 'structurally_attested_history_candidate'
          : 'structurally_checked_no_history_candidate';
        count(natural.statuses, bucket);
        if (index) count(natural.followUpStatuses, bucket);
        natural.sourceFidelityChecks.mention += inspected.mentions.length;
        natural.sourceFidelityChecks.nominalPhrase += inspected.phrases.length;
        natural.sourceFidelityChecks.suppliedDirective += inspected.supplied.length;
        natural.sourceFidelityChecks.answerObligation += inspected.answerObligations.length;
        natural.sourceFidelityChecks.historyCandidate += inspected.contextual.length;
        if (index && JSON.stringify(outputs) !== JSON.stringify(independentWires(ablation))) natural.variedSemanticOutput++;

        if (inspected.contextual.length) natural.historyCandidateTurns++;
        natural.historyCandidates += inspected.contextual.length;
        for (const { speaker } of inspected.contextual) count(natural.historyCandidateSpeakers, speaker);
        if (index && inspected.contextual.length && JSON.stringify(measure(inspected)) !== JSON.stringify(measure(baseline))) {
          natural.verifiedContextInfluence++;
        }
        if (modes.has('--private-evidence') && index && row.parse.sop) {
          const preceding = rows.slice(0, index);
          const stratum = pool === 'wildchat-1m' && eligibleForPacket(row, preceding, result, inspected);
          if (stratum) privateEvidence.push(toPacketEntry({ key, pool, index, row, preceding, result, inspected, stratum }));
        }
      } catch (error) {
        count(natural.statuses, 'mechanical_check_failed');
        if (index) count(natural.followUpStatuses, 'mechanical_check_failed');
        natural.mechanicalFailures.push({ keyDigest: digest(key), turn: index + 1, check: error.message.split('\n')[0] });
      } finally {
        natural.unscored++;
      }
    }
  }
  if (!original) {
    assert.equal(natural.conversations, 631);
    assert.equal(natural.userTurns, 1358);
  }
  const blindPacket = modes.has('--private-evidence') ? writePacket(privateEvidence, original ? 'wildchat-original' : 'wildchat-olivaw') : undefined;
  console.log(JSON.stringify({ controlledDigest, controlled, extendedRoles, bindings, originalWildChat: original?.summary, natural, blindPacket }, null, 2));
  if (natural.mechanicalFailures.length) process.exitCode = 1;
}
