import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { splitTerm } from './graph.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const catalog = parseSop(readFileSync(knowledge('stages/type-relation-support/catalog'), 'utf8'));
const schema = new SchemaValidator([knowledge('schema/data/type-relation-support')]);
const policyType = 'kb.relation_support_policy';
const supportType = 'kb.type_relation_support';
const candidateType = 'kb.relation_lookup_candidate';
const basisPoints = 10_000;

function validate(wires, referenceWires = []) {
  const checked = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!checked.ok) throw new TypeError('Invalid relation support circuit: ' + checked.violations[0]?.kind);
}

const number = (wire, key) => Number(field(wire, key));
const compareText = (left, right) => left < right ? -1 : left > right ? 1 : 0;

function ranking(policy) {
  const fields = attrValues(policy, 'rank_field');
  const directions = attrValues(policy, 'rank_direction').map(Number);
  if (fields.length !== directions.length || new Set(fields).size !== fields.length
      || directions.some(sign => Math.abs(sign) !== 1)) {
    throw new TypeError('Invalid relation support rank order');
  }
  const criteria = fields.map((key, index) => ({ key, sign: directions[index] }));
  return (left, right) => {
    for (const { key, sign } of criteria) {
      const difference = (number(left, key) - number(right, key)) * sign;
      if (difference) return difference;
    }
    return compareText(field(left, 'predicate'), field(right, 'predicate'))
      || compareText(field(left, 'type_iri'), field(right, 'type_iri'));
  };
}

export function relationSupportCatalog() {
  return structuredClone(catalog);
}

/** Compute source-local structural lookup hypotheses with a borrowed SQLite connection. */
export function createTypeRelationSupport(db, policy) {
  validate([policy]);
  if (policy.type !== policyType || number(policy, 'min_members') > number(policy, 'max_members')) {
    throw new TypeError('Invalid relation support policy');
  }
  const compare = ranking(policy);
  const maxMembers = number(policy, 'max_members');
  const maxEdges = number(policy, 'max_edges');
  const maxTypes = number(policy, 'max_types');
  const limit = number(policy, 'candidates');
  const byIri = db.prepare('SELECT t.id FROM term t JOIN namespace n ON t.ns=n.id WHERE n.uri=? AND t.tail=?');
  const byId = db.prepare('SELECT n.uri || t.tail AS iri FROM term t JOIN namespace n ON t.ns=n.id WHERE t.id=?');
  const term = iri => byIri.get(...splitTerm(iri))?.id;
  const iri = id => byId.get(id).iri;
  const source = db.prepare('SELECT id, sha256, prefix FROM graph_sources WHERE source=?').get(field(policy, 'source'));
  const membership = term(field(policy, 'membership'));
  const excluded = new Set([membership, ...attrValues(policy, 'exclude').map(term)]);
  const outgoing = db.prepare('SELECT p, ev FROM edge INDEXED BY edge_out WHERE s=? AND src=? ORDER BY p LIMIT ?');
  const typesOf = db.prepare('SELECT o, ev FROM edge INDEXED BY edge_out WHERE s=? AND p=? AND src=? LIMIT ?');
  const membersOf = db.prepare('SELECT s, ev FROM edge INDEXED BY edge_in WHERE o=? AND p=? AND src=? LIMIT ?');
  const aggregate = db.prepare(`
    SELECT json_extract(value,'$[1]') AS predicate, count(DISTINCT json_extract(value,'$[0]')) AS count,
      min(json_extract(value,'$[2]')) AS example
    FROM json_each(?) GROUP BY predicate
    HAVING count >= ? AND count * ? >= ? * ?
    ORDER BY predicate`);

  function profile(factory, type, omit) {
    const peers = membersOf.all(type, membership, source.id, maxMembers + 1);
    if (peers.length > maxMembers) return [];
    const members = new Map(peers.filter(row => !omit.has(row.s) && row.s !== type).map(row => [row.s, row.ev]));
    const observations = [];
    const digest = createHash('sha256');
    let denominator = 0;
    for (const [subject, custody] of [...members].sort(([left], [right]) => left - right)) {
      const rows = outgoing.all(subject, source.id, maxEdges + 1);
      if (rows.length > maxEdges) return [];
      denominator++;
      rows.sort((left, right) => left.p - right.p || compareText(left.ev, right.ev));
      digest.update(JSON.stringify([iri(subject), custody, rows.map(row => [iri(row.p), row.ev])]));
      observations.push(...rows.filter(row => !excluded.has(row.p)).map(row => [subject, row.p, row.ev]));
    }
    if (denominator < number(policy, 'min_members')) return [];
    const cohort_digest = digest.digest('hex');
    return aggregate.all(JSON.stringify(observations), number(policy, 'min_support'), basisPoints,
      denominator, number(policy, 'min_coverage_bp')).map(row => {
      const wire = factory.makeWire(factory.nextId('relation.support.'), supportType, {
        policy: policy.id, type_iri: iri(type), predicate: iri(row.predicate),
        training_members: denominator, supporting_members: row.count, coverage_bp: Math.floor(row.count * basisPoints / denominator),
        source: field(policy, 'source'), release_digest: source.sha256, cohort_digest, training_source_id: source.prefix + row.example,
      }, { policy: 'ref', type_iri: 'string', predicate: 'string', release_digest: 'string', cohort_digest: 'string', training_source_id: 'string' });
      factory.addWire(wire);
      return wire;
    });
  }

  function suggest(subject, { holdout = [], maskedPredicate } = {}) {
    const entity = term(subject);
    const factory = new Circuit([policy]);
    const empty = { candidates: [], supports: [], circuit: factory };
    if (entity === undefined || membership === undefined || !source?.sha256) return empty;
    if (holdout.length > maxMembers) throw new RangeError('Relation support holdout exceeds the policy budget');
    const outgoingRows = outgoing.all(entity, source.id, maxEdges + 1);
    const memberships = typesOf.all(entity, membership, source.id, maxTypes + 1);
    if (outgoingRows.length > maxEdges || memberships.length > maxTypes) return empty;
    const visible = new Set(outgoingRows.map(row => iri(row.p)).filter(predicate => predicate !== maskedPredicate));
    const omit = new Set([entity, ...holdout.map(term)]);
    const entries = new Map();
    for (const [type, custody] of new Map(memberships.map(row => [row.o, row.ev]))) {
      for (const support of profile(factory, type, omit)) {
        const predicate = field(support, 'predicate');
        if (visible.has(predicate)) continue;
        const previous = entries.get(predicate);
        if (!previous || compare(support, previous.support) < 0) entries.set(predicate, { support, custody });
      }
    }
    const chosen = [...entries.values()].sort((a, b) => compare(a.support, b.support)).slice(0, limit);
    const candidates = chosen.map(({ support, custody }) => factory.makeWire(
      factory.nextId('relation.lookup.'), candidateType, {
        subject, predicate: field(support, 'predicate'), support: support.id, membership_source_id: source.prefix + custody,
      }, { subject: 'string', predicate: 'string', support: 'ref', membership_source_id: 'string' }));
    const supports = chosen.map(({ support }) => support);
    validate([...supports, ...candidates], [policy]);
    return { candidates, supports, circuit: new Circuit([policy, ...supports, ...candidates]) };
  }
  return { suggest };
}
