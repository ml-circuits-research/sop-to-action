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
const typeCount = path => new Set(declarations(path).filter(w => w.type === 'core.type').map(w => attrFirst(w, 'of'))).size;
const schemas = {};
for (const entry of readdirSync(resolve(knowledge, 'schema'), { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.sop')) continue;
  const path = resolve(entry.parentPath, entry.name);
  schemas[relative(knowledge, path)] = typeCount(path);
}
const stages = parseWireStages(readFileSync(resolve(knowledge, 'stages/program.sop'), 'utf8'));
const interpreters = {};
for (const stage of stages.values()) {
  const rows = [...stage.ruleWorlds, ...stage.bindingWorlds].flatMap(path => declarations(resolve(knowledge, 'stages', path)));
  interpreters[stage.name] = {
    rules: rows.filter(w => w.type === 'graph.rule').length,
    bindings: rows.filter(w => w.type === 'exec.binding').length,
    defaultWires: declarations(resolve(knowledge, 'preferences', stage.preferenceWorld)).length,
  };
}
const portable = resolve(knowledge, 'data/browser.sqlite');
const path = values.db ?? (existsSync(portable) ? portable : resolve(knowledge,'data/knowledge.sqlite'));
const db = new DatabaseSync(path, { readOnly: true });
try {
  const sources = db.prepare('SELECT source, records, sop_sha256 FROM sources ORDER BY source').all();
  const info = {
    records: sources.reduce((count, row) => count + row.records, 0),
    sources, localSchemaFiles: Object.keys(schemas).length, localTypes: Object.values(schemas).reduce((a, b) => a + b, 0),
    schemas, externalSyntaxTypes: typeCount(externalSyntax), stages: interpreters,
    templates: declarations(resolve(knowledge, 'cnl/answers.sop')).filter(w => w.type === 'cnl.template').length,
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
  info.totalWires = info.assertions + (info.indexedLabelPairs ?? 0);
  if (values.distinct) {
    info.distinctNormalizedLabels = db.prepare('SELECT COUNT(*) AS n FROM (SELECT label FROM records GROUP BY label)').get().n;
    info.distinctRelations = db.prepare('SELECT COUNT(DISTINCT relation) AS n FROM records').get().n;
  }
  console.log(JSON.stringify(info, null, 2));
} finally { db.close(); }
