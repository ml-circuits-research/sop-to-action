/**
 * SKW-style shard headers (sop-knowledge-worlds conventions), shared by the ingest scripts,
 * the SKW exporter (tools/export-to-skw.mjs) and the one-off migration of existing shards.
 *
 * A shard header is a run of comment lines before the first wire:
 *
 *   # <world>/shards/<name>: <one-line description of what the shard holds>
 *   # sources: <source ids, versions collapsed>
 *   # license: <SPDX id or AND expression>
 *   # script: <tool> (<path>)
 *   # named=model on every fact wire (LLM/dataset-written): <state of the annotation>
 *   # <further notes, one line each: what an earlier header said>
 *
 * Nothing here knows a domain: the description, the sources and the counts come out of the
 * wires that are written. `# sources:` and `# license:` are the two lines the SKW validator
 * reads (tools/lib/licenses.mjs there; a share-alike licence never shares a file with another).
 */

const SOURCES_PREFIX = '# sources:';
const LICENSE_PREFIX = '# license:';
const SCRIPT_PREFIX = '# script:';
const NAMED_PREFIX = '# named=model';

/** Collapse `core.source` values into SKW's `sources:` summary (id + version, then slash groups). */
export function summarizeSources(values) {
  const entries = [...new Set((values || []).filter((v) => v !== null && v !== undefined && String(v).trim() !== '').map((v) => String(v).trim()))].sort();
  if (!entries.length) return 'unknown';
  const groups = new Map();
  for (const entry of entries) {
    const [id, ...rest] = entry.split(/\s+/);
    const version = rest.join(' ').trim();
    const head = id.split('/')[0];
    if (!groups.has(head)) groups.set(head, { ids: new Map() });
    const group = groups.get(head);
    if (!group.ids.has(id)) group.ids.set(id, new Set());
    if (version) group.ids.get(id).add(version);
  }
  const parts = [];
  for (const [head, group] of groups) {
    const ids = [...group.ids.entries()];
    if (ids.length === 1) {
      const [id, versions] = ids[0];
      const list = [...versions];
      if (!list.length) parts.push(id);
      else if (list.length === 1) parts.push(`${id} ${list[0]}`);
      else parts.push(`${id} (${list.length} versions)`);
      continue;
    }
    parts.push(`${head}/* (${ids.length} categories)`);
  }
  return parts.join(', ');
}

function namedLine(named, namedNote) {
  if (named === 'model') return `${NAMED_PREFIX} on every fact wire (LLM/dataset-written): every fact wire carries named=model`;
  return `${NAMED_PREFIX} on every fact wire (LLM/dataset-written): none — ${namedNote || 'values are imported verbatim from the sources above'}`;
}

/** Build the header block (a string ending in a newline; the caller adds the blank line). */
export function buildShardHeader({ world, shard, description, sources, license, script, named = 'none', namedNote, notes = [] }) {
  const lines = [`# ${world}/shards/${shard}: ${String(description || shard).replace(/\s+/g, ' ').trim()}`];
  lines.push(`${SOURCES_PREFIX} ${Array.isArray(sources) ? summarizeSources(sources) : String(sources || 'unknown')}`);
  lines.push(`${LICENSE_PREFIX} ${license || 'CC0-1.0'}`);
  lines.push(`${SCRIPT_PREFIX} ${script || 'tools/export-to-skw.mjs'}`);
  lines.push(namedLine(named, namedNote));
  for (const note of notes || []) {
    const text = String(note).trim();
    if (!text) continue;
    lines.push(text.startsWith('#') ? text : `# ${text}`);
  }
  return `${lines.join('\n')}\n`;
}

/** Split a .sop text into its leading comment/blank block and the rest. */
export function splitHeader(text) {
  const lines = String(text ?? '').split('\n');
  const headerLines = [];
  let i = 0;
  for (; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed === '' || trimmed.startsWith('#')) headerLines.push(lines[i]);
    else break;
  }
  return { headerLines, body: lines.slice(i).join('\n') };
}

/**
 * Read a shard header back. `description`, `sources`, `license`, `script` and `named` are the
 * SKW-style fields; `notes` keeps every other comment line (an older header, merged, not lost).
 */
export function parseShardHeader(text) {
  const { headerLines, body } = splitHeader(text);
  const out = { world: null, shard: null, description: null, sources: null, license: null, script: null, named: null, notes: [], headerLines, body };
  for (const raw of headerLines) {
    const line = raw.trim();
    if (!line) continue;
    const title = /^#\s*([kw.]?[\w.-]+)\/shards\/([\w.-]+):\s*(.*)$/.exec(line);
    if (title && out.description === null) {
      out.world = title[1];
      out.shard = title[2];
      out.description = title[3].trim();
      continue;
    }
    if (line.startsWith(SOURCES_PREFIX) && out.sources === null) {
      out.sources = line.slice(SOURCES_PREFIX.length).trim();
      continue;
    }
    if (line.startsWith(LICENSE_PREFIX) && out.license === null) {
      out.license = line.slice(LICENSE_PREFIX.length).trim();
      continue;
    }
    if (line.startsWith(SCRIPT_PREFIX) && out.script === null) {
      out.script = line.slice(SCRIPT_PREFIX.length).trim();
      continue;
    }
    if (line.startsWith(NAMED_PREFIX) && out.named === null) {
      out.named = line.slice(line.indexOf(':', NAMED_PREFIX.length) + 1).trim();
      continue;
    }
    out.notes.push(line.replace(/^#\s*/, ''));
  }
  return out;
}

/** A description of a shard built from the wires themselves: counts by type and the keys used. */
export function describeShardWires(wires, { maxKeys = 6 } = {}) {
  const byType = new Map();
  for (const wire of wires || []) {
    if (!byType.has(wire.type)) byType.set(wire.type, []);
    byType.get(wire.type).push(wire);
  }
  if (!byType.size) return 'no wires';
  const parts = [];
  for (const [type, group] of byType) {
    const keys = [];
    for (const wire of group) {
      for (const key of Object.keys(wire.attrs || {})) {
        if (key !== 'core.source' && !keys.includes(key)) keys.push(key);
      }
    }
    const shown = keys.slice(0, maxKeys).join(', ');
    const more = keys.length > maxKeys ? ', …' : '';
    parts.push(`${group.length} ${type} ${group.length === 1 ? 'wire' : 'wires'}${keys.length ? ` (${shown}${more})` : ''}`);
  }
  return parts.join('; ');
}
