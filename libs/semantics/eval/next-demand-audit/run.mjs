import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { interpretSemanticGoals } from '../../src/index.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { officialNativeCases } from '../native-event-frames/source.mjs';

const knowledge = name => new URL('../../../../knowledge/' + name + '.sop', import.meta.url);
const read = url => parseSop(readFileSync(url, 'utf8'));
const lexiconLocation = knowledge('stages/information-demands/catalog');
const lexicon = read(lexiconLocation);
const rules = loadGraphRules(knowledge('stages/information-demands/rules'));
const proposal = loadGraphRules(new URL('./embedded-scope.sop', import.meta.url));
const auditCatalog = read(new URL('./diagnostic-policy.sop', import.meta.url));
const forms = lexicon.filter(w => w.type === 'lex.information_form');
const leads = new Set(forms.map(w => field(w, 'lead').toLowerCase()));
const choice = new Set(auditCatalog.filter(w => w.type === 'audit.choice_marker').flatMap(w => attrValues(w, 'word')));
const governedPorts = lexicon.filter(w => w.type === 'lex.information_nominal_port').map(w => field(w, 'port'));
const graphSeedTypes = new Set(['sem.request_goal', 'sem.syntax_goal_candidate']);
const [windowPolicy] = read(knowledge('preferences/defaults/semantic-context-window'));
const window = Number(field(windowPolicy, 'frames'));
const { values } = parseArgs({ options: { cases: { type: 'boolean' } } });

function adjacency(syntax) {
  const links = new Map();
  const connect = (source, edge, target) => {
    if (!links.has(source)) links.set(source, []);
    links.get(source).push({ edge, target });
  };
  for (const wire of syntax) {
    if (wire.type === 'syntax.clause') {
      for (const slot of governedPorts) {
        for (const target of attrValues(wire, slot)) connect(wire.id, wire.id, target);
      }
    }
    if (wire.type === 'syntax.relation') connect(field(wire, 'from'), wire.id, field(wire, 'to'));
    if (wire.type === 'syntax.coordination') {
      for (const target of attrValues(wire, 'conjunct')) connect(wire.id, wire.id, target);
    }
  }
  return links;
}

function neighborhood(byId, links, root) {
  const paths = new Map([[root, []]]);
  const edges = new Map();
  for (const [id, path] of paths) {
    for (const { edge, target } of links.get(id) ?? []) {
      if (byId.get(edge)?.type === 'syntax.relation') edges.set(edge, [...path, edge]);
      if (!paths.has(target) && byId.has(target)) paths.set(target, [...path, edge]);
    }
  }
  return new Map([...paths, ...edges]);
}

function exactCues(wire, slot, values, path) {
  return values.flatMap((word, index) => {
    const lead = word.toLowerCase();
    if (!leads.has(lead)) return [];
    const next = values[index + 1]?.toLowerCase();
    const relevant = forms.filter(form => field(form, 'lead') === lead
      && (!field(form, 'tail') || field(form, 'tail') === next));
    return [{ wire: wire.id, path, slot, index, form: word, next, lexemes: relevant.map(form => form.id),
      licensed: relevant.some(form => attrValues(form, 'site').includes(slot)
        && (!attrValues(form, 'nominal_head').length
          || attrValues(form, 'nominal_head').includes(field(wire, 'head')?.toLowerCase()))) }];
  });
}

function operatorCues(byId, paths) {
  const exact = [], opaque = [], markers = [], choices = [];
  for (const [id, path] of paths) {
    const wire = byId.get(id);
    const slots = wire.type === 'syntax.clause' ? ['modifier', 'verb', 'auxiliary']
      : wire.type === 'syntax.nominal' ? ['head', 'dependent'] : [];
    for (const slot of slots) {
      const values = attrValues(wire, slot);
      exact.push(...exactCues(wire, slot, values, path));
      for (const [index, value] of values.entries()) {
        const tokens = value.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);
        if (tokens.length > 1 && tokens.some(token => leads.has(token))) opaque.push({ wire: id, path, slot, index });
      }
    }
    if (wire.type === 'syntax.relation') {
      for (const [index, marker] of attrValues(wire, 'marker').entries()) {
        if (marker.toLowerCase().split(/[^\p{L}\p{M}]+/u).some(token => leads.has(token))) {
          markers.push({ wire: id, path, slot: 'marker', index });
        }
      }
    }
    if (wire.type === 'syntax.coordination' && attrValues(wire, 'conjunction').some(word => choice.has(word.toLowerCase()))) {
      choices.push({ wire: id, path, slot: 'conjunction' });
    }
  }
  return { exact, opaque, markers, choices };
}

function blockedFamily(cue, goalScopes, nominalOwners, byId, root) {
  const owner = byId.get(cue.wire);
  if (!cue.licensed) return 'lexeme_outside_declared_site';
  if (owner.type === 'syntax.clause') {
    if (goalScopes.has(owner.id)) return 'licensed_site_without_demand';
    return field(owner, 'form') === 'interrogative' ? 'nested_interrogative_scope_missing' : 'embedded_clause_form';
  }
  if (cue.slot === 'head' && attrValues(owner, 'dependent').length) return 'nominal_head_not_bare';
  const direct = governedPorts.some(slot => attrValues(byId.get(root), slot).includes(owner.id));
  if (direct && !nominalOwners.has(owner.id)) return 'direct_nominal_ownership_rejected';
  return nominalOwners.has(owner.id) ? 'licensed_site_without_demand' : 'nominal_outside_governed_port';
}

const bump = (table, key) => { table[key] = (table[key] ?? 0) + 1; };
const fresh = () => ({
  turns: 0, interrogativeGoals: 0, noDemand: 0, primary: {}, shape: {}, exactCueFamilies: {},
  embeddedProbeGoals: 0, embeddedProbeNestedDemands: 0, embeddedProbeOtherDemandsOnAuditedTurns: 0,
});
const cohorts = { natural: fresh(), official: fresh() };
const examples = {};
const records = [];
const probeExamples = [];

function audit(syntax, prior, position, speaker, group, turn) {
  const stats = cohorts[group];
  stats.turns++;
  const currentAddresses = new Set(syntax.map(wire => wire.id));
  let id = 'audit.current';
  while (currentAddresses.has(id)) id += '.next';
  const current = { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } };
  const a2 = interpretSemanticGoals([...syntax, current], { priorFrames: prior });
  const demandsByGoal = Map.groupBy(a2.informationDemands, wire => field(wire, 'goal'));
  const questions = a2.roots.filter(goal => field(a2.circuit.get(field(goal, 'clause')), 'form') === 'interrogative');
  const noDemand = questions.filter(goal => !demandsByGoal.has(goal.id));
  stats.interrogativeGoals += questions.length;
  stats.noDemand += noDemand.length;
  if (!noDemand.length) return;
  const byId = new Map(syntax.map(wire => [wire.id, wire]));
  const links = adjacency(syntax);
  const seed = [...syntax, ...a2.circuit.wires.filter(wire => graphSeedTypes.has(wire.type)), ...lexicon];
  const baseline = runGraphProgram(seed, rules, { addressScope: 'information_demands' }).wires;
  const byAddress = (a, b) => a.id.localeCompare(b.id);
  const originalDemands = baseline.filter(wire => wire.type === 'sem.information_demand').sort(byAddress);
  assert.deepEqual(originalDemands, [...a2.informationDemands].sort(byAddress));
  const scopes = Map.groupBy(baseline.filter(wire => wire.type === 'ground.information_scope'), wire => field(wire, 'goal'));
  const owners = Map.groupBy(baseline.filter(wire => wire.type === 'ground.information_nominal'), wire => field(wire, 'clause'));
  for (const goal of noDemand) {
    const root = field(goal, 'clause');
    const clause = byId.get(root);
    const caseRef = { group, turn, goal: goal.id, clause: root };
    const paths = neighborhood(byId, links, root);
    const { exact, opaque, markers, choices } = operatorCues(byId, paths);
    const clauseScopes = new Set((scopes.get(goal.id) ?? []).map(wire => field(wire, 'clause')));
    const nominalOwners = new Set([...clauseScopes].flatMap(id => (owners.get(id) ?? []).map(wire => field(wire, 'owner'))));
    const families = [...new Set(exact.map(cue => blockedFamily(cue, clauseScopes, nominalOwners, byId, root)))];
    for (const family of families) bump(stats.exactCueFamilies, family);
    const primary = exact.length ? families.join('+') : opaque.length ? 'opaque_multiword_slot'
      : markers.length ? 'operator_token_in_relation_marker' : choices.length ? 'explicit_alternative_coordination'
        : attrValues(clause, 'auxiliary').length ? 'no_operator_with_auxiliary' : 'no_operator_without_auxiliary';
    bump(stats.primary, primary);
    bump(stats.shape, ['subject', 'complement', 'modifier'].map(slot => attrValues(clause, slot).length).join('/'));
    const record = { ...caseRef, primary, exact, opaque, markers, choices };
    records.push(record);
    const groupExamples = examples[primary] ??= [];
    if (groupExamples.length < 2) groupExamples.push(record);
  }
  const tested = new Set(noDemand.map(goal => goal.id));
  const replayed = runGraphProgram([...seed, ...auditCatalog], [...rules, ...proposal], { addressScope: 'information_demands' })
    .wires.filter(wire => wire.type === 'sem.information_demand');
  const oldIds = new Set(originalDemands.map(wire => wire.id));
  assert.deepEqual(replayed.filter(wire => oldIds.has(wire.id)).sort(byAddress), originalDemands);
  const discovered = replayed.filter(wire => tested.has(field(wire, 'goal')));
  stats.embeddedProbeOtherDemandsOnAuditedTurns += replayed.length - discovered.length - originalDemands.length;
  const byGoal = Map.groupBy(discovered, wire => field(wire, 'goal'));
  stats.embeddedProbeGoals += byGoal.size;
  stats.embeddedProbeNestedDemands += discovered.length;
  for (const [goal, demands] of byGoal) for (const demand of demands) {
    assert.equal(field(demand, 'scope'), 'nested');
    const [edge] = attrValues(demand, 'scope_relation');
    assert.equal(field(byId.get(edge), 'to'), field(demand, 'clause'));
    probeExamples.push({ group, turn, goal, clause: field(demand, 'clause'), edge,
      demand: demand.id, kind: field(demand, 'kind'), lexeme: field(demand, 'lexeme') });
  }
}

const { conversations, provenance: natural } = loadNativeDialogues();
for (const { key, rows } of conversations) {
  const earlier = [];
  for (const [index, { parse }] of rows.entries()) {
    const position = index + 1;
    const syntax = parseSop(parse.sop ?? '');
    audit(syntax, earlier.slice(-window), position, 'user', 'natural', key + '/' + position);
    earlier.push({ id: key + '/prior.' + position, position, speaker: 'user', syntax });
  }
}
const { fixtures, source: official } = officialNativeCases();
for (const { pool, item } of fixtures) {
  const { syntax, position, speaker } = item.current;
  audit(syntax, item.prior.slice(-window).map(frame => ({ ...frame, id: pool + '/' + item.id + '/prior.' + frame.position })),
    position, speaker, 'official', pool + '/' + item.id);
}
assert.equal(cohorts.natural.turns, 1358);
assert.equal(cohorts.official.turns, 480);
assert.equal(records.length, 270);
const files = [
  lexiconLocation, knowledge('stages/information-demands/rules'),
  new URL('./embedded-scope.sop', import.meta.url), new URL('./diagnostic-policy.sop', import.meta.url),
];
const digests = Object.fromEntries(files.map((file, i) => [
  ['catalog', 'rules', 'probe', 'auditPolicy'][i], createHash('sha256').update(readFileSync(file)).digest('hex'),
]));
console.log(JSON.stringify(values.cases ? records : {
  source: { natural, official, contextFrames: window, digests }, cohorts, examples, probeExamples,
}, null, 2));
