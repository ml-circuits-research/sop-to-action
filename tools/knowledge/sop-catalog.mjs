import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, formatSop, formatWire, readVal } from '../../libs/kernel/src/sop.mjs';
import { parseGraphRules } from '../../libs/kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../libs/kernel/src/schema-validator.mjs';
import { prepareSopCatalog } from '../../libs/knowledge/src/sop-catalog.mjs';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function readCatalogManifest(manifestPath) {
  const manifest = readFileSync(manifestPath);
  const spec = JSON.parse(manifest);
  if (spec.format !== 1 || !Array.isArray(spec.sources) || !spec.sources.length) throw new Error('Expected a nonempty SOP catalog manifest');
  const root = realpathSync(resolve(dirname(manifestPath instanceof URL ? fileURLToPath(manifestPath) : manifestPath), spec.root ?? '.'));
  const sources = spec.sources.map(({ world, source, path, sha256: expected, imports }) => {
    if (typeof path !== 'string' || !path.endsWith('.sop') || isAbsolute(path)) throw new Error('Expected a relative .sop path');
    const absolute = realpathSync(resolve(root, path));
    const name = relative(root, absolute);
    if (name === '..' || name.startsWith('..' + sep) || isAbsolute(name)) throw new Error('SOP source escapes the manifest root');
    const bytes = readFileSync(absolute);
    if (expected !== undefined && sha256(bytes) !== expected) throw new Error('SOP source fails its digest pin: ' + path);
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    return { world, source, path, text, imports };
  });
  const catalog = prepareSopCatalog(sources);
  const validation = spec.strict === true ? validateCatalogWorlds(catalog) : null;
  return { ...catalog, validation, manifestSha256: sha256(manifest) };
}

function validateCatalogWorlds(catalog) {
  const byWorld = Map.groupBy(catalog.sources, source => source.world);
  const schemaTypes = new Set(['core.type', 'core.slot', 'core.module']);
  const atom = (wire, key) => {
    const tokens = wire.attrs[key] ?? [];
    return tokens.length === 1 && readVal(tokens[0]).kind === 'atom' && attrFirst(wire, key) !== '';
  };
  const counts = { coreDeclarations: 0, concreteWires: 0, graphRules: 0 };
  for (const [world, sources] of byWorld) {
    const wires = sources.flatMap(source => source.wires);
    const imported = catalog.worlds.get(world).flatMap(name => byWorld.get(name).flatMap(source => source.wires
      .filter(wire => catalog.resolve(world, wire.id).targetWorld === name)));
    const schemaWires = [...imported, ...wires].filter(wire => schemaTypes.has(wire.type));
    for (const wire of wires.filter(wire => schemaTypes.has(wire.type))) {
      if (wire.type === 'core.module' ? !atom(wire, 'name') || !atom(wire, 'version')
        : !atom(wire, 'of') || (wire.type === 'core.slot' && !atom(wire, 'key'))) {
        throw new Error('Invalid SOP meta declaration identity: ' + world + '/' + wire.id);
      }
      for (const flag of ['closed', 'required', 'present', 'many', 'prefix', 'strict']) {
        if (Object.hasOwn(wire.attrs, flag) && (!atom(wire, flag) || !['true', 'false'].includes(attrFirst(wire, flag)))) {
          throw new Error('Invalid SOP meta declaration flag: ' + world + '/' + wire.id + '/' + flag);
        }
      }
      const kinds = new Set(['atom', 'string', 'ref', 'var', 'boolean', 'integer', 'number', 'any']);
      if (attrValues(wire, 'kind').some(kind => !kinds.has(kind))) {
        throw new Error('Invalid SOP meta declaration kind: ' + world + '/' + wire.id);
      }
      counts.coreDeclarations++;
    }
    const schema = new SchemaValidator();
    schema.loadSchemaText(formatSop(schemaWires));
    const concrete = wires.filter(wire => !schemaTypes.has(wire.type));
    if (concrete.some(wire => !schema.types.has(wire.type))) {
      const undeclared = concrete.find(wire => !schema.types.has(wire.type));
      throw new Error('No owning schema in SOP world ' + world + ' for ' + undeclared.type + ' (' + undeclared.id + ')');
    }
    const check = schema.validate(concrete, { strictUnknownTypes: true, referenceWires: imported });
    if (!check.ok) throw new Error('Invalid concrete SOP in ' + world + ': ' + JSON.stringify(check.violations[0]));
    for (const wire of concrete) {
      for (const token of Object.values(wire.attrs).flat()) {
        const { kind, v } = readVal(token);
        if (kind === 'ref' && catalog.resolve(world, v).status !== 'resolved') {
          throw new Error('Unresolved concrete SOP reference: ' + world + '/' + wire.id);
        }
      }
    }
    const rules = concrete.filter(wire => wire.type === 'graph.rule');
    parseGraphRules(formatSop(rules));
    counts.graphRules += rules.length;
    counts.concreteWires += concrete.length;
  }
  return counts;
}

const ddl = `
  CREATE TABLE sop_world (world TEXT PRIMARY KEY) WITHOUT ROWID;
  CREATE TABLE sop_import (
    world TEXT NOT NULL REFERENCES sop_world(world), imported TEXT NOT NULL REFERENCES sop_world(world),
    PRIMARY KEY(world, imported)
  ) WITHOUT ROWID;
  CREATE TABLE sop_source (
    world TEXT NOT NULL REFERENCES sop_world(world), source TEXT NOT NULL, path TEXT, sha256 TEXT NOT NULL, wires INTEGER NOT NULL,
    PRIMARY KEY(world, source)
  ) WITHOUT ROWID;
  CREATE TABLE sop_wire (
    world TEXT NOT NULL, id TEXT NOT NULL, type TEXT NOT NULL, source TEXT NOT NULL, ordinal INTEGER NOT NULL, sop TEXT NOT NULL,
    PRIMARY KEY(world,id), UNIQUE(world,source,ordinal),
    FOREIGN KEY(world,source) REFERENCES sop_source(world,source)
  ) WITHOUT ROWID;
  CREATE TABLE sop_slot (
    world TEXT NOT NULL, wire_id TEXT NOT NULL, key TEXT NOT NULL, ordinal INTEGER NOT NULL, position INTEGER NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('atom','string','ref','var')), raw TEXT NOT NULL, value TEXT NOT NULL, folded TEXT NOT NULL,
    PRIMARY KEY(world,wire_id,key,ordinal), UNIQUE(world,wire_id,position),
    FOREIGN KEY(world,wire_id) REFERENCES sop_wire(world,id)
  ) WITHOUT ROWID;
  CREATE TABLE sop_reference (
    world TEXT NOT NULL, wire_id TEXT NOT NULL, key TEXT NOT NULL, ordinal INTEGER NOT NULL, position INTEGER NOT NULL,
    target_id TEXT NOT NULL, target_world TEXT, status TEXT NOT NULL CHECK(status IN ('resolved','unresolved','ambiguous','variable')),
    PRIMARY KEY(world,wire_id,key,ordinal),
    CHECK((status='resolved') = (target_world IS NOT NULL)),
    FOREIGN KEY(world,wire_id,key,ordinal) REFERENCES sop_slot(world,wire_id,key,ordinal),
    FOREIGN KEY(target_world,target_id) REFERENCES sop_wire(world,id)
  ) WITHOUT ROWID;
  CREATE TABLE sop_declaration (
    world TEXT NOT NULL, wire_id TEXT NOT NULL, declared_type TEXT NOT NULL, declaration_kind TEXT NOT NULL,
    PRIMARY KEY(world,wire_id,declared_type),
    FOREIGN KEY(world,wire_id) REFERENCES sop_wire(world,id)
  ) WITHOUT ROWID;
  CREATE INDEX sop_wire_type ON sop_wire(world,type,id);
  CREATE INDEX sop_slot_exact ON sop_slot(world,key,value,kind,wire_id);
  CREATE INDEX sop_slot_folded ON sop_slot(world,key,folded,kind,wire_id);
  CREATE INDEX sop_reference_target ON sop_reference(target_world,target_id);
  CREATE INDEX sop_declaration_type ON sop_declaration(declared_type,world,declaration_kind,wire_id);
  CREATE VIEW sop_wire_declared_type AS
    SELECT w.world, w.id AS wire_id, w.type, d.world AS declaring_world, d.wire_id AS declaration_id
    FROM sop_wire w JOIN sop_declaration d ON d.declared_type=w.type AND d.declaration_kind='core.type'
    WHERE d.world=w.world OR EXISTS (SELECT 1 FROM sop_import i WHERE i.world=w.world AND i.imported=d.world);
`;

/** Add the catalog to the base database. DDL and all joined rows share one transaction. */
export function ingestSopCatalog(db, catalog) {
  const { worlds, sources, resolve: resolveRef } = catalog;
  db.exec('SAVEPOINT sop_catalog');
  try {
    db.exec(ddl);
    const putWorld = db.prepare('INSERT INTO sop_world VALUES (?)');
    const putImport = db.prepare('INSERT INTO sop_import VALUES (?,?)');
    const putSource = db.prepare('INSERT INTO sop_source VALUES (?,?,?,?,?)');
    const putWire = db.prepare('INSERT INTO sop_wire VALUES (?,?,?,?,?,?)');
    const putSlot = db.prepare('INSERT INTO sop_slot VALUES (?,?,?,?,?,?,?,?,?)');
    const putRef = db.prepare('INSERT INTO sop_reference VALUES (?,?,?,?,?,?,?,?)');
    const putDeclaration = db.prepare('INSERT INTO sop_declaration VALUES (?,?,?,?)');
    for (const world of [...worlds.keys()].sort()) putWorld.run(world);
    for (const world of [...worlds.keys()].sort()) for (const imported of worlds.get(world)) putImport.run(world, imported);
    for (const { world, source, path, sha256, wires } of sources) {
      putSource.run(world, source, path, sha256, wires.length);
      wires.forEach((wire, ordinal) => putWire.run(world, wire.id, wire.type, source, ordinal, formatWire(wire)));
    }
    const counts = { wires: 0, slots: 0, references: 0, declarations: 0 };
    for (const { world, wires } of sources) {
      counts.wires += wires.length;
      for (const wire of wires) {
        let position = 0;
        for (const [key, tokens] of Object.entries(wire.attrs)) {
          tokens.forEach((raw, ordinal) => {
            const { kind, v } = readVal(raw);
            putSlot.run(world, wire.id, key, ordinal, position, kind, raw, v, v.toLowerCase());
            counts.slots++;
            if (kind === 'ref') {
              const { status, targetWorld } = resolveRef(world, v);
              putRef.run(world, wire.id, key, ordinal, position, v, targetWorld, status);
              counts.references++;
            }
            position++;
          });
        }
        if (wire.type === 'core.type' || wire.type === 'core.slot') {
          for (const type of new Set((wire.attrs.of ?? []).map(token => readVal(token).v))) {
            putDeclaration.run(world, wire.id, type, wire.type);
            counts.declarations++;
          }
        }
      }
    }
    if (db.prepare("PRAGMA foreign_key_check('sop_reference')").get()) throw new Error('SOP catalog reference integrity check failed');
    db.exec('PRAGMA user_version=2; RELEASE sop_catalog');
    return { manifestSha256: catalog.manifestSha256 ?? null, validation: catalog.validation ?? null, ...counts, sources: sources.map(({ wires, ...source }) =>
      ({ ...source, wires: wires.length })) };
  } catch (error) {
    db.exec('ROLLBACK TO sop_catalog; RELEASE sop_catalog');
    throw error;
  }
}
