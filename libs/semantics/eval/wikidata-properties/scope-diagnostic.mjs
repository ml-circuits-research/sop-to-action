import assert from 'node:assert/strict';
import { createReadStream, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { attrFirst as field, attrValues as fields, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { selectNativeProperties } from '../../src/native-property-catalog.mjs';
import { projectNativeRelationEvidence } from '../../src/native-relation-evidence.mjs';
import { officialNativeCases } from '../native-event-frames/source.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';

const { values: flags } = parseArgs({ options: { details: { type: 'boolean' } } });
const pack = new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);
const digest = createHash('sha256');
for await (const chunk of createReadStream(pack)) digest.update(chunk);
const sqliteSha256 = digest.digest('hex');
const packManifest = JSON.parse(readFileSync(new URL('../../../../knowledge/data/browser-manifest.json', import.meta.url), 'utf8'));
assert.equal(sqliteSha256, packManifest.sqliteSha256);
const store = openKnowledgeStore({ path: pack });
assert.equal(store.sopCatalog.available, true);
const config = { knowledgeStore: store, propertyCatalog: 'wikidata5m', propertyShapes: 'of-and-possessive' };
const rules = loadGraphRules(new URL('counterfactual-scope.sop', import.meta.url));
const policy = parseSop(readFileSync(new URL('counterfactual-policy.sop', import.meta.url), 'utf8'));
const cohorts = {};
const examples = {};
const rows = [];
const counterfactual = { sameNominalValueTurns: 0, copularTurns: 0, copularSites: 0, unmodifiedAnchorTurns: 0, witnesses: [] };

function bump(object, key) {
  object[key] = (object[key] ?? 0) + 1;
}

function siteFor(nominal, goals, demands, local) {
  const ports = ['subject', 'complement'];
  const direct = [];
  for (const goal of goals) {
    const clause = local.get(field(goal, 'clause'));
    if (!clause) continue;
    for (const port of ports) if (fields(clause, port).includes(nominal.id)) {
      const localDemands = demands.filter(demand => field(demand, 'goal') === goal.id
        && field(demand, 'clause') === clause.id && field(demand, 'scope') === 'matrix');
      direct.push({ clause, port, localDemands });
    }
  }
  return direct;
}

function relationPaths(nominal, relations, local) {
  const paths = [];
  for (const relation of relations) {
    for (const [from, to] of [['from', 'to'], ['to', 'from']]) {
      if (!fields(relation, from).includes(nominal.id)) continue;
      for (const neighbor of fields(relation, to)) paths.push({
        endpoint: from, marker: fields(relation, 'marker'), neighbor: local.get(neighbor)?.type,
        attached: Boolean(fields(relation, 'attachment').length),
        negated: Boolean(fields(relation, 'negation').length),
        neighborHead: field(local.get(neighbor), 'head'),
      });
    }
  }
  return paths;
}

function reachableFromGoalPorts(roots, local, relations) {
  const reached = new Map();
  const queue = [];
  for (const goal of roots) {
    const clause = local.get(field(goal, 'clause'));
    if (!clause) continue;
    for (const port of ['subject', 'complement']) {
      for (const id of fields(clause, port)) queue.push([id, 'nominal']);
    }
    queue.push([clause.id, 'clause']);
  }
  for (let n = 0; n < queue.length; n++) {
    const [source, start] = queue[n];
    if (reached.has(source)) continue;
    reached.set(source, start);
    for (const relation of relations) {
      if (!fields(relation, 'from').includes(source)) continue;
      for (const target of fields(relation, 'to')) if (local.get(target)?.type === 'syntax.nominal') queue.push([target, start]);
    }
  }
  return reached;
}

function compareCopular(pool, key, projected, nominalLexemes, current) {
  const headlines = new Set(nominalLexemes.map(row => field(row, 'head').toLowerCase()));
  const lookup = id => projected.circuit.get(id);
  const propertyDemands = projected.informationDemands.filter(row => field(row, 'scope') === 'matrix'
    && field(row, 'site') === 'dependent' && field(row, 'kind') === 'value'
    && headlines.has(field(lookup(field(row, 'owner')), 'head')?.toLowerCase()));
  counterfactual.sameNominalValueTurns += Number(propertyDemands.length > 0);
  const result = runGraphProgram([...current, ...projected.roots, ...propertyDemands, ...nominalLexemes, ...policy], rules,
    { addressScope: 'scope_diagnostic' }).wires;
  const alternatives = result.filter(row => row.type === 'audit.copular_property_reading');
  const strict = new Set(result.filter(row => row.type === 'audit.unmodified_anchor').map(row => field(row, 'candidate')));
  counterfactual.copularTurns += Number(alternatives.length > 0);
  counterfactual.copularSites += alternatives.length;
  counterfactual.unmodifiedAnchorTurns += Number(strict.size > 0);
  for (const candidate of alternatives) {
    const owner = lookup(field(candidate, 'owner'));
    const property = lookup(field(candidate, 'property'));
    counterfactual.witnesses.push({ pool, key, property: field(property, 'head'), owner: field(owner, 'head'),
      ownerDependents: fields(owner, 'dependent'), unmodifiedAnchor: strict.has(candidate.id) });
  }
}

function run(pool, key, native, position, speaker, priorFrames) {
  const report = cohorts[pool] ??= { turns: 0, lexicalTurns: 0, lexicalSites: 0,
    furthestTurnClass: {}, siteClass: {}, indirectPosition: {}, demandedOwnerMarkers: {}, demandKinds: {},
    scopes: 0, candidates: 0, probes: 0, observations: 0, verified: 0 };
  report.turns++;
  const { selected } = selectNativeProperties(native, store.sopCatalog);
  if (!selected.length) return;
  report.lexicalTurns++;
  const lexicalHeads = new Set(selected.map(wire => field(wire, 'head').toLowerCase()));
  const local = new Map(native.map(wire => [wire.id, wire]));
  let current = 'diagnostic.current';
  while (local.has(current)) current += '.next';
  const input = [...native, { id: current, type: 'dialogue.current', attrs: { speaker: [speaker], position: [String(position)] } }];
  const projected = projectNativeRelationEvidence(input, { ...config, priorFrames });
  assert.equal(projected.propertyCatalogSelection.declarations, selected.length);
  report.scopes += projected.relationScopes.length;
  report.candidates += projected.propertyCandidates.length;
  report.probes += projected.propertyProbes.length;
  report.observations += projected.propertyObservations.length;
  report.verified += projected.relationEvidence.length;
  const roots = projected.roots;
  const demands = projected.informationDemands;
  const relations = native.filter(wire => wire.type === 'syntax.relation');
  const reachable = reachableFromGoalPorts(roots, local, relations);
  compareCopular(pool, key, projected, selected, native);
  let furthest = 0;
  for (const nominal of native.filter(wire => wire.type === 'syntax.nominal'
      && lexicalHeads.has(field(wire, 'head')?.toLowerCase()))) {
    report.lexicalSites++;
    const sites = siteFor(nominal, roots, demands, local);
    const paths = relationPaths(nominal, relations, local);
    const scope = [...projected.relationScopes, ...projected.propertyCandidates].find(row => field(row, 'property') === nominal.id);
    if (!sites.length && roots.length) {
      const otherDemand = demands.some(demand => field(demand, 'owner') === nominal.id);
      const nestedPort = native.some(clause => clause.type === 'syntax.clause'
        && ['subject', 'complement'].some(port => fields(clause, port).includes(nominal.id)));
      bump(report.indirectPosition, otherDemand ? 'same_nominal_non_direct_demand'
        : reachable.get(nominal.id) === 'nominal' ? 'attached_to_goal_nominal'
        : reachable.get(nominal.id) === 'clause' ? 'goal_clause_oblique_or_its_descendant'
        : nestedPort ? 'other_clause_port' : 'no_forward_nominal_path_from_goal');
    }
    const roles = sites.map(({ clause, port, localDemands }) => ({
      id: clause.id, port, form: field(clause, 'form'), predicate: field(clause, 'verb'),
      demands: localDemands.map(demand => ({ kind: field(demand, 'kind'), port: field(demand, 'port'),
        site: field(demand, 'site'), owner: field(demand, 'owner') === nominal.id ? 'property' : 'other' })),
    }));
    const hasDemand = roles.some(role => role.demands.length);
    const ownerLinks = paths.filter(path => path.endpoint === 'from' && path.neighbor === 'syntax.nominal');
    if (hasDemand) {
      for (const role of roles) for (const demand of role.demands) bump(report.demandKinds, demand.kind);
      for (const link of ownerLinks) bump(report.demandedOwnerMarkers, link.marker.join('+') || 'unmarked');
    }
    const classification = scope ? 5 : hasDemand && ownerLinks.length ? 4 : hasDemand ? 3 : roles.length ? 2 : roots.length ? 1 : 0;
    furthest = Math.max(furthest, classification);
    bump(report.siteClass, grades[classification]);
    if (hasDemand || scope) {
      (examples[grades[classification]] ??= []).push({ pool, key, head: field(nominal, 'head'),
        dependents: fields(nominal, 'dependent'), roles, paths, scope: scope?.type });
    }
  }
  bump(report.furthestTurnClass, grades[furthest]);
  if (flags.details) rows.push({ pool, key, classification: grades[furthest] });
}

const grades = ['no_goal', 'outside_direct_goal_port', 'goal_port_without_matrix_demand',
  'matrix_demand_no_outgoing_nominal_link', 'matrix_demand_and_nominal_link', 'current_scope_or_candidate'];
let pins;
try {
  const official = officialNativeCases();
  for (const { item } of official.fixtures) {
    const { syntax, position, speaker } = item.current;
    run(item.pool, item.id, syntax, position, speaker, item.prior.map(frame => ({
      ...frame, id: item.pool + '/' + item.id + '/m' + frame.position,
    })));
  }
  const natural = loadNativeDialogues();
  for (const conversation of natural.conversations) {
    const prior = [];
    for (const row of conversation.rows) {
      const syntax = parseSop(row.parse.sop ?? '');
      const key = conversation.key + '/m' + row.position;
      run('natural', key, syntax, row.position, 'user', prior);
      prior.push({ id: key, position: row.position, speaker: 'user', syntax });
    }
  }
  const transfer = new URL('../official-benchmarks/ifeval/transfer/', import.meta.url);
  const bytes = readFileSync(new URL('native.json.gz', transfer));
  const transferSha256 = createHash('sha256').update(bytes).digest('hex');
  assert.equal(transferSha256, JSON.parse(readFileSync(new URL('manifest.json', transfer), 'utf8')).compressedSha256);
  for (const { id, frames: [frame] } of JSON.parse(gunzipSync(bytes)).rows)
    run('transfer', id, parseSop(frame.sop ?? ''), 1, 'user', []);
  pins = { sqliteSha256, official: official.source, natural: natural.provenance, transferSha256 };
} finally {
  store.close();
}
assert.equal(Object.values(cohorts).reduce((sum, row) => sum + row.turns, 0), 2159);
assert.equal(Object.values(cohorts).reduce((sum, row) => sum + row.lexicalTurns, 0), 148);
console.log(JSON.stringify({ pins, cohorts, counterfactual, examples, ...(rows.length ? { rows } : {}) }, null, 2));
