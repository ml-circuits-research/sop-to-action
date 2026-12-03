import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst, parseSop } from '../../src/core/sop.mjs';
import { parseWireStages } from '../../src/core/wire-stages.mjs';

const knowledge = fileURLToPath(new URL('../../knowledge/', import.meta.url));
const externalSyntax = fileURLToPath(new URL('../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url));
const { values } = parseArgs({ options: { db: { type: 'string' }, distinct: { type: 'boolean' } } });
const declarations = path => parseSop(readFileSync(path, 'utf8'));
const declaredTypes = path => declarations(path).filter(wire => wire.type === 'core.type')
  .map(wire => attrFirst(wire, 'of'));

const schemaPaths = readdirSync(resolve(knowledge, 'schema'), { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name.endsWith('.sop'))
  .map(entry => resolve(entry.parentPath, entry.name)).sort();
const schemas = {};
const localTypes = new Set();
for (const path of schemaPaths) {
  const types = new Set(declaredTypes(path));
  schemas[relative(knowledge, path)] = types.size;
  for (const type of types) localTypes.add(type);
}

const stages = parseWireStages(readFileSync(resolve(knowledge, 'stages/program.sop'), 'utf8'));
const worlds = new Map();
const readWorld = path => {
  if (!worlds.has(path)) worlds.set(path, declarations(path));
  return worlds.get(path);
};
const interpreters = {};
const defaultWorlds = new Set();
for (const stage of stages.values()) {
  const programPaths = new Set([...stage.ruleWorlds, ...stage.bindingWorlds]
    .map(path => resolve(knowledge, 'stages', path)));
  const preferencePath = resolve(knowledge, 'preferences', stage.preferenceWorld);
  const defaultPaths = new Set([preferencePath, ...stage.contextWorlds.map(path => resolve(knowledge, path))]);
  const programWires = [...programPaths].flatMap(readWorld);
  const defaults = [...defaultPaths].flatMap(readWorld).filter(wire => wire.type !== 'wire.stage_preference');
  interpreters[stage.name] = {
    rules: programWires.filter(wire => wire.type === 'graph.rule').length,
    bindings: programWires.filter(wire => wire.type === 'exec.binding').length,
    defaultWires: defaults.length,
    budgetWires: readWorld(preferencePath).filter(wire => wire.type === 'wire.stage_preference').length,
  };
  for (const path of defaultPaths) defaultWorlds.add(path);
}
const defaults = [...defaultWorlds].flatMap(readWorld);
const portable = resolve(knowledge, 'data/browser.sqlite');
const path = values.db ?? (existsSync(portable) ? portable : resolve(knowledge,'data/knowledge.sqlite'));
const db = new DatabaseSync(path, { readOnly: true });
try {
  const sources = db.prepare('SELECT source, records, sop_sha256 FROM sources ORDER BY source').all();
  const info = {
    records: sources.reduce((count, row) => count + row.records, 0),
    sources, localSchemaFiles: Object.keys(schemas).length, localTypes: localTypes.size,
    schemas, externalSyntaxTypes: new Set(declaredTypes(externalSyntax)).size, stages: interpreters,
    templates: defaults.filter(wire => wire.type === 'cnl.template').length,
    fragmentTemplates: defaults.filter(wire => wire.type === 'cnl.fragment_template').length,
  };
  info.database = path;
  if (db.prepare("SELECT 1 FROM sqlite_schema WHERE name='graph_sources'").get()) {
    info.graphSources = db.prepare('SELECT source,edges,sha256 FROM graph_sources ORDER BY source').all();
    info.graphEdges = info.graphSources.reduce((n, row) => n + row.edges, 0);
    if (db.prepare("SELECT 1 FROM sqlite_schema WHERE name='preferred_label'").get()) {
      info.preferredDisplayLabels = db.prepare('SELECT COUNT(*) AS n FROM preferred_label').get().n;
    }
    info.indexedLabelPairs = db.prepare('SELECT COUNT(*) AS n FROM alias').get().n;
  }
  info.assertions = info.records + (info.graphEdges ?? 0);
  info.dataWires = info.assertions + (info.indexedLabelPairs ?? 0);
  if (db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='sop_wire'").get()) {
    const byType = db.prepare('SELECT type, COUNT(*) AS n FROM sop_wire GROUP BY type ORDER BY type').all();
    info.sopCatalog = {
      worlds: db.prepare('SELECT COUNT(*) AS n FROM sop_world').get().n,
      sources: db.prepare('SELECT COUNT(*) AS n FROM sop_source').get().n,
      wires: byType.reduce((sum, row) => sum + row.n, 0),
      byType: Object.fromEntries(byType.map(({ type, n }) => [type, n])),
    };
  }
  info.totalWires = info.dataWires + (info.sopCatalog?.wires ?? 0);
  if (values.distinct) {
    info.distinctNormalizedLabels = db.prepare('SELECT COUNT(*) AS n FROM (SELECT label FROM records GROUP BY label)').get().n;
    info.distinctRelations = db.prepare('SELECT COUNT(DISTINCT relation) AS n FROM records').get().n;
  }
  console.log(JSON.stringify(info, null, 2));
} finally { db.close(); }
