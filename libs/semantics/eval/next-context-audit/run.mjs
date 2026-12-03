import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { officialNativeCases } from '../native-event-frames/source.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { projectNativeSemanticTurn } from '../../src/index.mjs';

const knowledge = relative => new URL('../../../../knowledge/' + relative + '.sop', import.meta.url);
const read = relative => parseSop(readFileSync(knowledge(relative), 'utf8'));
const [windowWire] = read('preferences/defaults/semantic-context-window');
const window = Number(field(windowWire, 'frames'));
const { conversations, provenance: natural } = loadNativeDialogues();
const { fixtures, source: official } = officialNativeCases();
const sqlite = new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);
const hash = createHash('sha256');
for await (const chunk of createReadStream(sqlite)) hash.update(chunk);
const store = openKnowledgeStore({ path: sqlite });

const catalog = read('stages/participant-options/catalog');
const contextPolicies = catalog.filter(wire => wire.type === 'sem.participant_context_policy' && field(wire, 'source') === 'history');
const forms = new Set(contextPolicies.flatMap(wire => attrValues(wire, 'form')));
const participantRules = loadGraphRules(knowledge('stages/participant-options/rules'))
  .filter(rule => rule.emit.every(template => template.type.startsWith('ground.participant_')
    && !template.type.includes('context') && !template.type.endsWith('frame')));
const slotPolicies = catalog.filter(wire => wire.type === 'sem.participant_slot_policy');
const referenceForms = new Set(catalog.filter(wire => wire.type === 'sem.participant_reference_form')
  .flatMap(wire => attrValues(wire, 'surface')));
const remoteCache = new Map();
const proposalRules = loadGraphRules(new URL('./copular-site.sop', import.meta.url));
const markedRules = loadGraphRules(new URL('./context-site.sop', import.meta.url));
const markedCatalog = parseSop(readFileSync(new URL('./context-policy.sop', import.meta.url), 'utf8'));
const frameCatalog = read('stages/native-record-evidence/catalog')
  .filter(wire => ['sem.native_record_frame', 'sem.native_record_policy'].includes(wire.type));
const proposalCatalog = [...catalog, ...frameCatalog];
const hist = (obj, key) => { obj[key] = (obj[key] ?? 0) + 1; };
const fresh = () => ({
  turns: 0, goals: 0, turnsWithHistory: 0, goalsWithHistory: 0, goalsWithEligibleHistory: 0,
  goalsWithMissingPredicate: 0, compositeGoals: 0, goalsWithRoleAlternative: 0,
  unresolvedEventGoals: 0, unresolvedEventGoalsWithHistory: 0,
  unresolvedEventGoalsWithEligibleHistory: 0, unresolvedEventGoalsWithParticipantOptions: 0,
  unresolvedEventGoalsWithScopedSQLiteProof: 0,
  roleStates: {}, openRoles: {}, openRolePorts: {}, openPremises: {}, alternativesByRole: {},
  participantGoals: 0, siteStates: {}, emptySitesWithHistory: 0, emptySitesWithEligibleHistory: 0,
  sitesWithHistoryOption: 0, sitesWithLocalOption: 0, sitesWithOwnedSQLiteProof: 0,
  absentSiteShape: {}, absentSiteWithEligibleHistory: {}, absentSiteDemand: {},
  selectorSites: 0, selectorSitesWithEligibleHistory: 0,
  markedSites: 0, markedSitesWithEligibleHistory: 0, markedSiteMarkers: {},
  markedSitesWithEligibleHistoryAndNoGoalOptions: 0, markedSitesForUnresolvedEventGoals: 0,
  rolePreferences: 0,
  propertyScopesByStatus: {}, propertyReceipts: {}, propertyOrigins: {},
  recordScopes: 0, recordEvidence: 0, recordReceiptStatuses: {}, historicalRecordRequests: 0,
});

function eligibleFrame(frame) {
  if (remoteCache.has(frame.id)) return remoteCache.get(frame.id);
  const graph = runGraphProgram([...frame.syntax, ...catalog], participantRules).wires;
  const matrix = new Set(graph.filter(wire => wire.type === 'ground.participant_matrix'
    && forms.has(field(wire, 'form'))).map(wire => field(wire, 'clause')));
  const count = graph.filter(wire => wire.type === 'ground.participant_eligible_slot' && matrix.has(field(wire, 'clause'))).length;
  remoteCache.set(frame.id, count);
  return count;
}

function audit(a2, prior, totals) {
  const { circuit, roots } = a2;
  const history = prior.some(frame => frame.syntax.length > 0);
  const eligible = history && prior.some(frame => eligibleFrame(frame));
  const linked = (wire, slot) => circuit.get(field(wire, slot));
  totals.rolePreferences += circuit.byType('sem.native_event_role_preference').length;
  const roleEvents = Map.groupBy(circuit.byType('sem.native_event_frame'), wire => field(wire, 'goal'));
  const roles = Map.groupBy(circuit.byType('sem.native_event_role'), wire => field(wire, 'event'));
  const sitesByGoal = Map.groupBy(circuit.byType('sem.participant_site'), wire => field(wire, 'goal'));
  const optionsBySite = Map.groupBy(circuit.byType('sem.participant_option'), wire => field(wire, 'site'));
  const alternatives = new Set(circuit.byType('sem.goal_role_alternative').map(wire => field(wire, 'goal')));
  const relations = circuit.byType('sem.native_relation_evidence');
  const records = circuit.byType('sem.native_record_evidence');
  const allProofs = [...relations, ...records];
  const proofGoal = proof => field(linked(linked(proof, 'request'), 'scope'), 'goal');
  let anyAbsent = false;
  const unclearEventGoals = new Set();
  const supportedGoals = new Set(allProofs.map(proofGoal));
  const supportedOptions = new Set(allProofs.map(proof => field(linked(proof, 'request'), 'option')).filter(Boolean));

  totals.turns++;
  totals.goals += roots.length;
  totals.turnsWithHistory += Number(history);
  totals.goalsWithHistory += history ? roots.length : 0;
  totals.goalsWithEligibleHistory += eligible ? roots.length : 0;
  for (const goal of roots) {
    const candidate = linked(goal, 'candidate');
    const clause = linked(goal, 'clause');
    const sites = sitesByGoal.get(goal.id) ?? [];
    const goalRoles = (roleEvents.get(goal.id) ?? []).flatMap(event => roles.get(event.id) ?? []);
    const unresolved = goalRoles.some(role => field(role, 'status') !== 'supported');
    totals.goalsWithMissingPredicate += Number(!!field(candidate, 'predicate_status'));
    totals.compositeGoals += Number(!!field(goal, 'coordination'));
    totals.goalsWithRoleAlternative += Number(alternatives.has(goal.id));
    totals.participantGoals += Number(sites.length > 0);
    if (unresolved) {
      unclearEventGoals.add(goal.id);
      totals.unresolvedEventGoals++;
      totals.unresolvedEventGoalsWithHistory += Number(history);
      totals.unresolvedEventGoalsWithEligibleHistory += Number(eligible);
      totals.unresolvedEventGoalsWithParticipantOptions += Number(sites.some(site => optionsBySite.has(site.id)));
      totals.unresolvedEventGoalsWithScopedSQLiteProof += Number(supportedGoals.has(goal.id));
    }
    for (const role of goalRoles) {
      const status = field(role, 'status');
      const requirement = linked(role, 'requirement');
      const key = field(requirement, 'port_kind') + '/' + field(role, 'role');
      hist(totals.roleStates, status);
      if (status === 'open') {
        hist(totals.openRoles, key);
        const needed = field(requirement, 'port_kind');
        const frame = linked(role, 'event');
        const own = linked(frame, 'clause');
        let nativeNominals;
        if (needed === 'direct_complement') {
          const values = attrValues(own, 'complement').map(id => circuit.get(id));
          hist(totals.openRolePorts, values.length ? 'direct_complement_present' : 'direct_complement_absent');
          if (!values.length) hist(totals.openPremises, 'direct_complement_absent');
          nativeNominals = values.filter(wire => wire?.type === 'syntax.nominal');
          if (values.length && !nativeNominals.length) hist(totals.openPremises, 'direct_complement_not_nominal');
        } else {
          const markers = new Set(attrValues(requirement, 'marker').map(word => word.toLowerCase()));
          const outgoing = circuit.byType('syntax.relation').filter(wire => field(wire, 'from') === own.id);
          const compatible = outgoing.some(wire => attrValues(wire, 'marker')
            .some(word => markers.has(word.toLowerCase())));
          hist(totals.openRolePorts, compatible ? 'marked_relation_present' : 'marked_relation_absent');
          if (!compatible) hist(totals.openPremises, 'licensed_marker_absent');
          nativeNominals = outgoing.filter(wire => attrValues(wire, 'marker').length === 1
            && markers.has(field(wire, 'marker').toLowerCase()) && !attrValues(wire, 'negation').length)
            .map(wire => linked(wire, 'to')).filter(wire => wire?.type === 'syntax.nominal');
          if (compatible && !nativeNominals.length) hist(totals.openPremises, 'marked_relation_not_usable_nominal');
        }
        if (nativeNominals.length) {
          const members = attrValues(linked(requirement, 'head_class'), 'member').map(word => word.toLowerCase());
          const fits = !members.length || nativeNominals.some(wire => members.includes(field(wire, 'head')?.toLowerCase()));
          hist(totals.openPremises, fits ? 'other_constraint' : 'declared_head_class_missing');
        }
      }
      if (status === 'alternatives') hist(totals.alternativesByRole, key);
    }
    for (const site of sites) {
      const options = optionsBySite.get(site.id) ?? [];
      hist(totals.siteStates, options.length === 0 ? 'empty' : options.length === 1 ? 'sole_option' : 'competing_options');
      totals.emptySitesWithHistory += Number(!options.length && history);
      totals.emptySitesWithEligibleHistory += Number(!options.length && eligible);
      totals.sitesWithHistoryOption += Number(options.some(option => field(option, 'source') === 'history'));
      totals.sitesWithLocalOption += Number(options.some(option => field(option, 'source') === 'local'));
      totals.sitesWithOwnedSQLiteProof += Number(options.some(option => supportedOptions.has(option.id)));
    }
    if (!clause) continue;
    for (const policy of slotPolicies) {
      const slot = field(policy, 'slot');
      for (const nominalId of attrValues(clause, slot)) {
        const head = field(circuit.get(nominalId), 'head');
        if (!referenceForms.has(head) || sites.some(site => field(site, 'nominal') === nominalId && field(site, 'slot') === slot)) continue;
        const key = slot + '/' + (head?.toLowerCase() ?? '(empty)') + '/' + (field(clause, 'verb')?.toLowerCase() ?? '(missing)');
        hist(totals.absentSiteShape, key);
        const demands = circuit.byType('sem.information_demand').filter(wire => field(wire, 'goal') === goal.id);
        hist(totals.absentSiteDemand, [field(clause, 'form'),
          demands.map(wire => field(wire, 'kind')).sort().join('+') || '(none)'].join('/'));
        anyAbsent = true;
        if (eligible) hist(totals.absentSiteWithEligibleHistory, key);
      }
    }
  }
  if (anyAbsent) {
    const present = new Set(circuit.wires.map(wire => wire.id));
    const seed = [...circuit.wires, ...proposalCatalog.filter(wire => !present.has(wire.id))];
    const sites = runGraphProgram(seed, proposalRules).firings.flatMap(firing => firing.produced);
    totals.selectorSites += sites.length;
    totals.selectorSitesWithEligibleHistory += eligible ? sites.length : 0;
  }
  const scoped = new Set(roots.map(goal => field(goal, 'clause')).filter(Boolean));
  if (circuit.byType('syntax.relation').some(edge => scoped.has(field(edge, 'from'))
      && referenceForms.has(field(linked(edge, 'to'), 'head')))) {
    const present = new Set(circuit.wires.map(wire => wire.id));
    const seed = [...circuit.wires, ...catalog.filter(wire => !present.has(wire.id)), ...markedCatalog];
    const marked = runGraphProgram(seed, markedRules).firings.flatMap(firing => firing.produced);
    totals.markedSites += marked.length;
    totals.markedSitesWithEligibleHistory += eligible ? marked.length : 0;
    for (const candidate of marked) {
      const goal = field(candidate, 'goal');
      hist(totals.markedSiteMarkers, field(linked(candidate, 'relation'), 'marker')?.toLowerCase());
      totals.markedSitesForUnresolvedEventGoals += Number(unclearEventGoals.has(goal));
      const anyGoalOption = (sitesByGoal.get(goal) ?? []).some(site => optionsBySite.has(site.id));
      totals.markedSitesWithEligibleHistoryAndNoGoalOptions += Number(eligible && !anyGoalOption);
    }
  }
  for (const wire of circuit.byType('sem.native_relation_assessment')) hist(totals.propertyScopesByStatus, field(wire, 'status'));
  for (const wire of circuit.byType('sem.native_relation_receipt')) hist(totals.propertyReceipts, field(wire, 'status'));
  for (const wire of circuit.byType('sem.native_relation_request')) hist(totals.propertyOrigins, field(wire, 'origin'));
  for (const wire of circuit.byType('sem.native_record_receipt')) hist(totals.recordReceiptStatuses, field(wire, 'status'));
  totals.recordScopes += circuit.byType('sem.native_record_scope').length;
  totals.recordEvidence += records.length;
  totals.historicalRecordRequests += circuit.byType('sem.native_record_request').filter(wire => field(wire, 'origin') === 'history').length;
}

function project(cohort, syntax, position, speaker, prior) {
  const ids = new Set(syntax.map(wire => wire.id));
  let id = 'audit.current';
  while (ids.has(id)) id += '.next';
  const current = { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } };
  audit(projectNativeSemanticTurn([...syntax, current], { priorFrames: prior, knowledgeStore: store }), prior, cohort);
}

const cohorts = { natural: fresh(), official: fresh() };
try {
  for (const { key, rows } of conversations) {
    const prior = [];
    for (const [index, { parse }] of rows.entries()) {
      const syntax = parseSop(parse.sop ?? '');
      const position = index + 1;
      project(cohorts.natural, syntax, position, 'user', prior.slice(-window));
      prior.push({ id: key + '/prior.' + position, position, speaker: 'user', syntax });
    }
  }
  for (const { pool, item } of fixtures) {
    const { syntax, position, speaker } = item.current;
    project(cohorts.official, syntax, position, speaker, item.prior.slice(-window)
      .map(frame => ({ ...frame, id: pool + '/' + item.id + '/prior.' + frame.position })));
  }
} finally {
  store.close();
}
assert.equal(cohorts.natural.turns, 1358);
assert.equal(cohorts.official.turns, 480);
console.log(JSON.stringify({ source: { natural, official, sqliteSha256: hash.digest('hex'), contextFrames: window }, cohorts }, null, 2));
