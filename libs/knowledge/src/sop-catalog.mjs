import { createHash } from 'node:crypto';
import { formatSop, parseSop, readVal } from '../../kernel/src/sop.mjs';

const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const keyOf = (world, id) => JSON.stringify([world, id]);
const assertName = value => {
  if (typeof value !== 'string' || !value || value.includes('\0')) throw new TypeError('Expected a nonempty catalog name');
  return value;
};
const sha256 = text => createHash('sha256').update(text).digest('hex');

/** Canonical input is stored as parsed wires, independently of whitespace or comments. */
export function prepareSopCatalog(sources = []) {
  const entries = new Map();
  const worlds = new Map();
  const prepared = sources.map(({ world, source, path = null, text, wires, imports = [] }) => {
    assertName(world);
    assertName(source);
    if (!Array.isArray(imports) || imports.some(name => assertName(name) === world)
        || imports.length !== new Set(imports).size) throw new TypeError('Invalid catalog import list');
    const referenced = [...imports].sort(compare);
    if (worlds.has(world) && JSON.stringify(worlds.get(world)) !== JSON.stringify(referenced)) {
      throw new Error('Sources disagree on imports for world ' + world);
    }
    worlds.set(world, referenced);
    if ((typeof text === 'string') === Array.isArray(wires)) throw new TypeError('Supply exactly one SOP text or wire array');
    const input = text ?? formatSop(wires);
    const parsed = parseSop(input);
    if (wires && JSON.stringify(parsed) !== JSON.stringify(wires)) throw new TypeError('Expected canonical SOP wire objects');
    const sha = sha256(input);
    return { world, source, path, sha256: sha, wires: parsed };
  }).sort((a, b) => compare(a.world, b.world) || compare(a.source, b.source));

  const sourcesSeen = new Set();
  for (const source of prepared) {
    const sourceKey = keyOf(source.world, source.source);
    if (sourcesSeen.has(sourceKey)) throw new Error('Duplicate SOP source ' + sourceKey);
    sourcesSeen.add(sourceKey);
    for (const imported of worlds.get(source.world)) {
      if (!worlds.has(imported)) throw new Error('Unknown imported SOP world ' + imported);
    }
    source.wires.forEach((wire, ordinal) => {
      const key = keyOf(source.world, wire.id);
      if (entries.has(key)) throw new Error('Duplicate SOP wire ' + key);
      entries.set(key, { wire, source: { world: source.world, source: source.source, path: source.path, sha256: source.sha256, ordinal } });
    });
  }

  function resolve(world, id) {
    if (id.startsWith('?')) return { status: 'variable', targetWorld: null };
    if (entries.has(keyOf(world, id))) return { status: 'resolved', targetWorld: world };
    const imports = worlds.get(world).filter(candidate => entries.has(keyOf(candidate, id)));
    if (imports.length === 1) return { status: 'resolved', targetWorld: imports[0] };
    return { status: imports.length ? 'ambiguous' : 'unresolved', targetWorld: null };
  }
  return { sources: prepared, worlds, entries, resolve };
}

function query({ world, type, where = {}, whereFolded = {}, after, limit = 100 }) {
  assertName(world);
  if (type !== undefined) assertName(type);
  if (after !== undefined) assertName(after);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10_000) throw new RangeError('Use a catalog limit between 1 and 10000');
  const filters = [];
  for (const [folded, slots] of [[false, where], [true, whereFolded]]) {
    for (const [key, selector] of Object.entries(slots)) {
      assertName(key);
      const { value, kind } = typeof selector === 'string' ? { value: selector } : selector;
      if (typeof value !== 'string' || (kind !== undefined && !['ref', 'string', 'var', 'atom'].includes(kind))) {
        throw new TypeError('Expected a decoded value or {kind, value} selector');
      }
      filters.push({ key, kind, folded, value: folded ? value.toLowerCase() : value });
    }
  }
  return { world, type, after, limit, filters };
}

const inWorld = (worlds, world) => [world, ...(worlds.get(world) ?? [])];
const decodeWire = row => row && parseSop(row.sop)[0];

export function memorySopCatalog(sources) {
  const { entries, worlds, resolve } = prepareSopCatalog(sources);
  const lookup = (world, id) => entries.get(keyOf(assertName(world), assertName(id)));
  return {
    available: Boolean(worlds.size),
    get(world, id) { return structuredClone(lookup(world, id)?.wire); },
    source(world, id) { return structuredClone(lookup(world, id)?.source); },
    find(options) {
      const { world, type, after, limit, filters } = query(options);
      const matched = [...entries.values()].filter(row => row.source.world === world
        && (type === undefined || row.wire.type === type)
        && (after === undefined || row.wire.id > after)
        && filters.every(({ key, kind, folded, value }) => (Object.hasOwn(row.wire.attrs, key) ? row.wire.attrs[key] : []).some(token => {
          const decoded = readVal(token);
          return (!kind || decoded.kind === kind) && (folded ? decoded.v.toLowerCase() : decoded.v) === value;
        })));
      return structuredClone(matched.sort((a, b) => compare(a.wire.id, b.wire.id)).slice(0, limit).map(row => row.wire));
    },
    references(world, id) {
      const wire = lookup(world, id)?.wire;
      return Object.entries(wire?.attrs ?? {}).flatMap(([key, tokens]) => tokens.flatMap((token, ordinal) => {
        const { kind, v } = readVal(token);
        return kind === 'ref' ? [{ key, ordinal, targetId: v, ...resolve(world, v) }] : [];
      }));
    },
    declarations(world, type) {
      assertName(world);
      assertName(type);
      const visible = new Set(inWorld(worlds, world));
      return [...entries.values()].filter(({ wire, source }) => visible.has(source.world)
        && ['core.type', 'core.slot'].includes(wire.type)
        && (wire.attrs.of ?? []).some(token => readVal(token).v === type))
        .sort((a, b) => compare(a.source.world, b.source.world) || compare(a.wire.id, b.wire.id))
        .map(({ wire, source }) => ({ world: source.world, wire: structuredClone(wire) }));
    },
  };
}

export function sqliteSopCatalog(db) {
  const byId = db.prepare('SELECT sop FROM sop_wire WHERE world=? AND id=?');
  const sourceById = db.prepare(`SELECT w.world, s.source, s.path, s.sha256, w.ordinal
    FROM sop_wire w JOIN sop_source s USING (world,source) WHERE w.world=? AND w.id=?`);
  const targetById = db.prepare(`SELECT key, ordinal, target_id AS targetId, status, target_world AS targetWorld
    FROM sop_reference WHERE world=? AND wire_id=? ORDER BY position`);
  const declarations = db.prepare(`SELECT w.world, w.sop FROM sop_declaration d JOIN sop_wire w ON w.world=d.world AND w.id=d.wire_id
    WHERE d.declared_type=? AND (d.world=? OR d.world IN (SELECT imported FROM sop_import WHERE world=?))
    ORDER BY w.world,w.id`);
  return {
    available: true,
    get(world, id) { return decodeWire(byId.get(assertName(world), assertName(id))); },
    source(world, id) {
      const row = sourceById.get(assertName(world), assertName(id));
      return row && { ...row };
    },
    find(options) {
      const { world, type, after, limit, filters } = query(options);
      const predicates = ['w.world=?'];
      const values = [world];
      if (type !== undefined) { predicates.push('w.type=?'); values.push(type); }
      if (after !== undefined) { predicates.push('w.id>?'); values.push(after); }
      for (const { key, kind, folded, value } of filters) {
        const column = folded ? 'folded' : 'value';
        predicates.push(`w.id IN (SELECT wire_id FROM sop_slot WHERE world=? AND key=? AND ${column}=?${kind ? ' AND kind=?' : ''})`);
        values.push(world, key, value);
        if (kind) values.push(kind);
      }
      const rows = db.prepare('SELECT w.sop FROM sop_wire w WHERE ' + predicates.join(' AND ') + ' ORDER BY w.id LIMIT ?')
        .all(...values, limit);
      return rows.map(decodeWire);
    },
    references(world, id) {
      return targetById.all(assertName(world), assertName(id)).map(row => ({ ...row }));
    },
    declarations(world, type) {
      return declarations.all(assertName(type), assertName(world), world).map(row => ({ world: row.world, wire: decodeWire(row) }));
    },
  };
}
