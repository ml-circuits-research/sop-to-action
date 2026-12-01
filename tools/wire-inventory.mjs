/**
 * Read-only wire inventory of the primary `.sop` knowledge files.
 *
 *   node tools/wire-inventory.mjs          # the knowledge/ tree
 *   node tools/wire-inventory.mjs --skw    # … plus the published sop-knowledge-worlds catalog
 *
 * Every `.sop` file is counted once per folder: files, lines, wires (lines starting with `@`) and
 * the wire types (`@id <type> …`), so the owner can audit the corpus size per subtree, domain,
 * source and category without opening the files. Nothing is written, nowhere.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
export const KNOWLEDGE_ROOT = join(REPO_ROOT, 'knowledge');
export const SKW_WORLDS_ROOT = '/home/salboaie/work/sopworlds/sop-knowledge-worlds/docs/worlds';

/** Every `.sop` file under `root` (dot-directories skipped), as absolute paths, sorted. */
export function listSopFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const absPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(absPath);
        continue;
      }
      if (entry.name.endsWith('.sop') && statSync(absPath).isFile()) out.push(absPath);
    }
  };
  if (existsSync(root)) walk(resolve(root));
  return out.sort();
}

/** Count the lines, the wires and the wire types of one `.sop` text. */
export function countSopText(text) {
  const lines = String(text ?? '').split('\n');
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  const types = new Map();
  let wires = 0;
  for (const line of lines) {
    if (!line.startsWith('@')) continue;
    wires += 1;
    const type = line.split(/\s+/)[1];
    if (!type) continue;
    types.set(type, (types.get(type) || 0) + 1);
  }
  return { lines: lines.length, wires, types };
}

/** `k.practical.qa:900, k.culture.item:12` — biggest type first, so the column stays readable. */
export function formatTypes(types, separator = ', ') {
  return [...types.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([type, count]) => `${type}:${count}`)
    .join(separator);
}

function emptyRow() {
  return { files: 0, lines: 0, wires: 0, types: new Map() };
}

function addTo(row, counts) {
  row.files += 1;
  row.lines += counts.lines;
  row.wires += counts.wires;
  for (const [type, count] of counts.types) row.types.set(type, (row.types.get(type) || 0) + count);
}

/**
 * Inventory of a `.sop` tree, keyed by the folder of each file (relative to `root`), so a nested
 * dataset shard layout shows up as one row per source/category folder.
 */
export function inventoryTree(root) {
  const rows = new Map();
  for (const absPath of listSopFiles(root)) {
    const relDir = relative(resolve(root), absPath).replace(/\\/g, '/').split('/').slice(0, -1).join('/') || '.';
    if (!rows.has(relDir)) rows.set(relDir, emptyRow());
    addTo(rows.get(relDir), countSopText(readFileSync(absPath, 'utf8')));
  }
  const total = emptyRow();
  for (const row of rows.values()) {
    total.files += row.files;
    total.lines += row.lines;
    total.wires += row.wires;
    for (const [type, count] of row.types) total.types.set(type, (total.types.get(type) || 0) + count);
  }
  return { rows: [...rows.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)), total };
}

function markdownTable(headers, rows) {
  const lines = [`| ${headers.join(' | ')} |`, `|${headers.map(() => '---').join('|')}|`];
  for (const row of rows) lines.push(`| ${row.join(' | ')} |`);
  return lines.join('\n');
}

export function renderKnowledgeTable(inventory) {
  const rows = inventory.rows.map(([dir, row]) => [dir, row.files, row.lines, row.wires, formatTypes(row.types) || '—']);
  rows.push(['**TOTAL**', inventory.total.files, inventory.total.lines, inventory.total.wires, formatTypes(inventory.total.types) || '—']);
  return markdownTable(['subtree / domain / source / category', 'files', 'lines', 'wires', 'wire types'], rows);
}

export function renderSkwTable(inventory) {
  const rows = inventory.rows.map(([dir, row]) => [dir, row.files, row.lines, row.wires, formatTypes(row.types) || '—']);
  rows.push(['**TOTAL**', inventory.total.files, inventory.total.lines, inventory.total.wires, formatTypes(inventory.total.types) || '—']);
  return markdownTable(['world', 'files', 'lines', 'wires', 'wire types'], rows);
}

export function parseInventoryArgs(argv) {
  const options = { skw: false, help: false };
  for (const arg of argv) {
    if (arg === '--skw') options.skw = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

export function runWireInventory({ skw = false } = {}) {
  const knowledge = inventoryTree(KNOWLEDGE_ROOT);
  const out = [
    `# Wire inventory — ${relative(REPO_ROOT, KNOWLEDGE_ROOT).replace(/\\/g, '/')}/ (primary .sop files; read-only)`,
    '',
    renderKnowledgeTable(knowledge),
  ];
  if (skw) {
    const worlds = inventoryTree(SKW_WORLDS_ROOT);
    out.push('', `# Wire inventory — ${SKW_WORLDS_ROOT} (read-only, published SKW worlds)`, '');
    out.push(existsSync(SKW_WORLDS_ROOT) ? renderSkwTable(worlds) : `_not found: ${SKW_WORLDS_ROOT}_`);
  }
  return out.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let options;
  try {
    options = parseInventoryArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    console.error('usage: node tools/wire-inventory.mjs [--skw]');
    process.exit(2);
  }
  if (options.help) {
    console.log('usage: node tools/wire-inventory.mjs [--skw]');
    console.log('  (no flags)  count knowledge/ subtrees');
    console.log('  --skw       also count the published sop-knowledge-worlds catalog (read-only)');
    process.exit(0);
  }
  console.log(runWireInventory(options));
}
