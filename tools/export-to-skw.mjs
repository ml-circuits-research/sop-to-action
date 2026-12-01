#!/usr/bin/env node
/**
 * tools/export-to-skw.mjs — export one local domain as an sop-knowledge-worlds (SKW) style world.
 *
 *   node tools/export-to-skw.mjs <domain> [--out build/skw] [--root .]
 *
 * In:  <root>/knowledge/knowledge/<domain>/*.sop            our shards (k.<type>.<slug> wire ids)
 *      <root>/schemas/w.s2a.<domain>.schema.sop             our closed schema
 * Out: <out>/k.<domain>/WORLD.md, schema.sop, shards/*.sop, catalog.json, vocab.json
 *
 * The world name is `k.<domain>`; our types are already named after it (`k.culture.item` for
 * domain `culture`), so type and slot ids travel unchanged and every `of=`/`type=` reference
 * inside the payload keeps pointing at the same slot.
 *
 * Three generic transformations, no domain knowledge:
 *
 * 1. WIRES. `@<local>.<slug> <type> key=value …` becomes `@<type>.<slug> <type> key=value …`,
 *    i.e. `@k.culture.item.mona_lisa k.culture.item name=…` (SKW writes ids fully qualified, so
 *    the id is the wire's type plus the slug). The slug is the last dot segment of our id and is
 *    made unique inside its shard with a `_2`, `_3` suffix when two ids end alike. The payload
 *    (keys, values, order, `named=` annotations, `core.source=`) is copied verbatim.
 *    A `core.word` wire is vocabulary, not a fact: SKW keeps a world's words in its owned shard
 *    `<world>/shards/words.sop` with ids `<world>.word.<slug>`, so every `core.word` wire of
 *    every input shard is collected there.
 *
 * 2. SCHEMA. Our `w.s2a.<domain>` module is re-emitted in SKW module grammar: the module wire
 *    becomes `@<world> core.module name=<world> imports=k.named exports=<its own exports>`, each
 *    `core.type` gains `shared=true` and `extends=k.named.labelled` (SKW's shared slot group for
 *    the `named=` annotation) unless it already extends something, and every `core.slot` keeps
 *    `of= key= kind= many= enum= id= required= present=` exactly as written. Comments of the
 *    source schema are preserved where they were.
 *
 * 3. VOCAB. `vocab.json` maps a word to the shard ids that mention it. The rule is read off the
 *    schema's slot shapes, so it holds for any domain:
 *      a. identity slots (`id=true`) are indexed whole and by token (`k.culture.item.name`);
 *      b. `core.word` wires are indexed by their `text=` values, whole and by token (an alias
 *         shard's words are exactly what a reader may type);
 *      c. `many=true` slots of atom/string kind are indexed value by value and by token
 *         (`keywords` in k.practical.qa);
 *      d. any string value that reads as a question (ends with `?`) is indexed by token, which
 *         is how a `question` slot gets its words in without indexing prose (`answer`, `summary`,
 *         `lead_fact` never end with `?`).
 *    Tokens are lowercased, stripped of punctuation, at least 2 characters, and stop words of
 *    the NLU (`src/knowledge/lemmatize.mjs`) are dropped.
 *
 * Before anything is written the exported wires are validated against the exported schema with
 * our SchemaValidator (`strictUnknownTypes`), so a shard that drifts from its schema fails here.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrValues, formatWire, parseSop, readVal } from '../src/core/sop.mjs';
import { buildShardHeader, describeShardWires, parseShardHeader, splitHeader, summarizeSources } from '../src/ingest/skw-header.mjs';
import { STOP_WORDS, WH_WORDS } from '../src/knowledge/lemmatize.mjs';

export const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_OUT = 'build/skw';

/** The SKW base module every exported type extends (`extends=k.named.labelled`). */
const SKW_BASE_MODULE = 'k.named';
const SKW_BASE_SCHEMA = [
  '@k.named.labelled core.type of=k.named.labelled shared=true',
  '@k.named.labelled.named core.slot of=k.named.labelled key=named enum=model enum=no',
  '',
].join('\n');

const STOP = new Set([...STOP_WORDS, ...WH_WORDS]);
const ID_VALUE = /^[A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_][A-Za-z0-9_-]*)*$/;

/** The catalog lists source ids, not the per-fact `id version` strings: SKW's index.json shape. */
const sourceIds = (values) =>
  [...new Set((values || []).filter(Boolean).map((v) => String(v).trim().split(/\s+/)[0]))].sort();

const domainWorld = (domain) => `k.${String(domain).trim().toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;

/** Rebuild a .sop text line by line, translating wires and keeping comments and blank lines. */
function rewriteSopLines(body, translate) {
  return body
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return line;
      return parseSop(trimmed).map((wire) => formatWire(translate(wire))).join('\n');
    })
    .join('\n');
}

/** --- schema.sop ------------------------------------------------------------ */

export function translateSchema(schemaText, { world, fallbackSources = [] }) {
  const { headerLines, body } = splitHeader(schemaText);
  const wires = parseSop(body);
  const moduleWire = wires.find((w) => w.type === 'core.module');
  const typeIds = wires.filter((w) => w.type === 'core.type').map((w) => attrValues(w, 'of')[0]).filter(Boolean);
  const exportsList = moduleWire ? attrValues(moduleWire, 'exports') : typeIds;
  const sources = [...new Set(wires.flatMap((w) => attrValues(w, 'core.source')))];

  const translate = (wire) => {
    if (wire.type === 'core.module') {
      const attrs = { name: [world] };
      if (wire.attrs.version) attrs.version = [...wire.attrs.version];
      attrs.imports = [SKW_BASE_MODULE];
      attrs.exports = [...exportsList];
      if (wire.attrs['core.source']) attrs['core.source'] = [...wire.attrs['core.source']];
      return { id: world, type: 'core.module', attrs };
    }
    if (wire.type === 'core.type') {
      const attrs = { of: [...wire.attrs.of] };
      attrs.extends = wire.attrs.extends?.length ? [...wire.attrs.extends] : [`${SKW_BASE_MODULE}.labelled`];
      attrs.shared = ['true'];
      if (wire.attrs.closed) attrs.closed = [...wire.attrs.closed];
      if (wire.attrs['core.source']) attrs['core.source'] = [...wire.attrs['core.source']];
      return { id: wire.id, type: wire.type, attrs };
    }
    return wire;
  };

  const translatedBody = rewriteSopLines(body, translate);
  const allSources = sources.length ? sources : fallbackSources;
  const header = buildShardHeader({
    world,
    shard: 'schema',
    description: `the closed schema of the world: ${typeIds.length ? typeIds.join(', ') : 'no types'}, its keys and their domains`,
    sources: allSources.length ? allSources : undefined,
    license: 'Apache-2.0',
    script: 'tools/export-to-skw.mjs',
    notes: headerLines.map((l) => l.trim()).filter(Boolean),
  }).replace(`# ${world}/shards/schema: `, `# ${world}: `);
  return { text: `${header}\n${translatedBody.replace(/^\n+/, '')}`, types: typeIds, sources };
}

/** --- shards/*.sop ---------------------------------------------------------- */

function slugOf(id) {
  const parts = String(id).split('.');
  return parts[parts.length - 1];
}

function uniqueSlug(base, used) {
  const clean = base.replace(/[^A-Za-z0-9_-]/g, '_') || 'x';
  if (!used.has(clean)) {
    used.add(clean);
    return clean;
  }
  let n = 2;
  while (used.has(`${clean}_${n}`)) n += 1;
  const slug = `${clean}_${n}`;
  used.add(slug);
  return slug;
}

/**
 * SKW writes a word's slot as a bare id (`of=k.animals.animal.name`), never as a string: an id
 * value that a host wrote quoted is unquoted here. Any other value keeps its quotes.
 */
function bareIdTokens(attrs) {
  const out = {};
  for (const [key, values] of Object.entries(attrs || {})) {
    out[key] = key === 'of' || key === 'means'
      ? values.map((raw) => {
        const value = readVal(raw);
        return value.kind === 'string' && ID_VALUE.test(value.v) ? value.v : raw;
      })
      : values;
  }
  return out;
}

export function translateShardWires(wires, { world }) {
  const facts = [];
  const words = [];
  const usedFacts = new Set();
  const usedWords = new Set();
  for (const wire of wires) {
    const slugBase = slugOf(wire.id);
    if (wire.type === 'core.word') {
      const slug = uniqueSlug(slugBase, usedWords);
      words.push({ id: `${world}.word.${slug}`, type: wire.type, attrs: bareIdTokens(wire.attrs) });
      continue;
    }
    const slug = uniqueSlug(slugBase, usedFacts);
    // The type id already carries the world (`k.culture.item` for domain `culture`): the exported
    // id is that type plus the slug, which is SKW's `@<world>.<type>.<slug>`.
    facts.push({ id: `${wire.type}.${slug}`, type: wire.type, attrs: wire.attrs });
  }
  return { facts, words };
}

function shardOutputName(fileName) {
  return fileName.replace(/\.sop$/, '');
}

/** --- the export ------------------------------------------------------------ */

export function exportDomainToSkw({ domain, root = REPO_ROOT, outDir = DEFAULT_OUT }) {
  const world = domainWorld(domain);
  const knowledgeDir = resolve(root, 'knowledge/knowledge', domain);
  const schemaPath = resolve(root, 'schemas', `w.s2a.${domain}.schema.sop`);
  if (!existsSync(knowledgeDir)) throw new Error(`no domain directory ${knowledgeDir}`);
  if (!existsSync(schemaPath)) throw new Error(`no schema ${schemaPath}`);

  const worldDir = resolve(root, outDir, world);
  const shardsDir = join(worldDir, 'shards');
  mkdirSync(shardsDir, { recursive: true });

  const files = readdirSync(knowledgeDir).filter((f) => f.endsWith('.sop')).sort();
  if (!files.length) throw new Error(`no .sop shards in ${knowledgeDir}`);
  const inputs = files.map((file) => {
    const text = readFileSync(join(knowledgeDir, file), 'utf8');
    const header = parseShardHeader(text);
    return { file, name: shardOutputName(file), header, wires: parseSop(header.body) };
  });
  const inputSources = [...new Set(inputs.flatMap((input) => input.wires.flatMap((w) => attrValues(w, 'core.source'))))].sort();

  const schema = translateSchema(readFileSync(schemaPath, 'utf8'), { world, fallbackSources: inputSources });

  const shardSummaries = [];
  const allWords = [];
  const wordShardIds = new Map();
  const vocabulary = new Map();
  const slotIndex = indexSlots(parseSop(schema.text));
  let factWires = 0;
  let wordWires = 0;
  const savedChunk = [];

  const addVocab = (term, shardId) => {
    const word = normalizeTerm(term);
    if (!word) return;
    if (!vocabulary.has(word)) vocabulary.set(word, new Set());
    vocabulary.get(word).add(shardId);
  };
  const addTokens = (text, shardId) => {
    for (const token of tokensOf(text)) addVocab(token, shardId);
  };

  const writeShard = (name, wires, { description, sources, license, script, named, notes }) => {
    const header = buildShardHeader({ world, shard: name, description, sources, license, script, named, notes });
    savedChunk.push({ name, text: `${header}\n${wires.map(formatWire).join('\n')}\n`, wires });
  };

  for (const { name, header, wires } of inputs) {
    const shardId = `${world}/shards/${name}`;
    const { facts, words } = translateShardWires(wires, { world });
    factWires += facts.length;
    wordWires += words.length;

    for (const wire of [...facts, ...words]) indexWire(wire, slotIndex, shardId, addVocab, addTokens);
    for (const wire of words) {
      allWords.push(wire);
      wordShardIds.set(wire.id, shardId);
    }

    if (!facts.length && name === 'words') continue;
    const sources = [...new Set(wires.flatMap((w) => attrValues(w, 'core.source')))];
    const license = header.license || 'CC0-1.0';
    const description = header.description || describeShardWires(wires);
    writeShard(name, facts, {
      description,
      sources: sources.length ? sources : header.sources,
      license,
      script: header.script || 'tools/export-to-skw.mjs',
      named: facts.some((w) => (w.attrs.named || []).length) ? 'model' : 'none',
      notes: header.notes,
    });
    shardSummaries.push({ id: shardId, name, wires: facts.length, keys: identityKeys(facts, slotIndex), sources: sourceIds(sources), license });
  }

  if (allWords.length) {
    writeShard('words', allWords, {
      description: `${allWords.length} core.word wires: the words and aliases of this world's facts`,
      sources: [...new Set(allWords.flatMap((w) => attrValues(w, 'core.source')))],
      license: shardSummaries[0]?.license || 'CC0-1.0',
      script: 'tools/export-to-skw.mjs',
      named: 'none',
      notes: ['The owned vocabulary shard of SKW: the words of a world live beside it, never in its schema.'],
    });
    shardSummaries.push({ id: `${world}/shards/words`, name: 'words', wires: allWords.length, keys: [], sources: shardSummaries[0]?.sources || [], license: shardSummaries[0]?.license || 'CC0-1.0' });
  }

  // Whole-value terms (a phrase such as "The Starry Night") are vocabulary keys too.
  for (const word of allWords) {
    for (const textValue of attrValues(word, 'text')) {
      const whole = normalizeTerm(textValue);
      if (whole) addVocab(whole, wordShardIds.get(word.id));
    }
  }

  // Validate the exported wires against the exported schema before writing anything.
  const validator = new SchemaValidator([]);
  validator.loadSchemaText(SKW_BASE_SCHEMA);
  validator.loadSchemaText(schema.text);
  const exportedWires = savedChunk.flatMap((c) => (c.name === 'words' ? [] : c.wires));
  const result = validator.validate(exportedWires, { strictUnknownTypes: true });
  if (!result.ok) {
    const sample = result.violations.slice(0, 5).map((v) => `${v.kind}: @${v.id} ${v.key || ''} ${v.why || ''}`.trim());
    throw new Error(`exported wires violate the exported schema (${result.violations.length}): ${sample.join(' | ')}`);
  }

  // Write it out.
  for (const chunk of savedChunk) {
    writeFileSync(join(shardsDir, `${chunk.name}.sop`), chunk.text, 'utf8');
  }
  writeFileSync(join(worldDir, 'schema.sop'), `${schema.text}\n`, 'utf8');

  const vocab = {};
  for (const word of [...vocabulary.keys()].sort()) vocab[word] = [...vocabulary.get(word)].sort();

  const sources = sourceIds(shardSummaries.flatMap((s) => s.sources || []));
  const licenses = [...new Set(shardSummaries.map((s) => s.license).filter(Boolean))].sort();
  const catalog = {
    id: world,
    version: '1',
    schema: `${world}/schema.sop`,
    vocabulary: allWords.length ? `${world}/shards/words.sop` : undefined,
    exports: schema.types,
    depends: [SKW_BASE_MODULE],
    indexedFields: indexedFields(slotIndex),
    shards: shardSummaries.map((s) => ({
      id: s.id,
      path: `${s.id}.sop`,
      wires: s.wires,
      bytes: Buffer.byteLength(readFileSync(join(shardsDir, `${s.name}.sop`)), 'utf8'),
      keys: s.keys,
      sources: s.sources,
      license: s.license,
      warnings: [],
    })),
    sources,
    licenses,
    warnings: [],
  };
  writeFileSync(join(worldDir, 'catalog.json'), `${JSON.stringify(catalog, null, 1)}\n`, 'utf8');
  writeFileSync(join(worldDir, 'vocab.json'), `${JSON.stringify(vocab, null, 1)}\n`, 'utf8');
  writeFileSync(join(worldDir, 'WORLD.md'), worldDoc({ world, domain, schema, catalog, vocab, shardSummaries, factWires, wordWires }), 'utf8');

  return {
    world,
    domain,
    outDir: worldDir,
    relativeOutDir: relative(process.cwd(), worldDir),
    types: schema.types,
    slots: parseSop(schema.text).filter((w) => w.type === 'core.slot').length,
    factWires,
    wordWires,
    shards: shardSummaries.map((s) => ({ id: s.id, wires: s.wires })),
    vocabEntries: Object.keys(vocab).length,
    catalog,
    vocab,
  };
}

/** --- schema indexes -------------------------------------------------------- */

function indexSlots(schemaWires) {
  const types = new Map();
  for (const wire of schemaWires) {
    if (wire.type === 'core.type') {
      const of = attrValues(wire, 'of')[0];
      if (of && !types.has(of)) types.set(of, { of, slots: [] });
    }
  }
  for (const wire of schemaWires) {
    if (wire.type !== 'core.slot') continue;
    const of = attrValues(wire, 'of')[0];
    const key = attrValues(wire, 'key')[0];
    if (!of || !key || !types.has(of)) continue;
    types.get(of).slots.push({
      key,
      id: attrValues(wire, 'id').includes('true'),
      many: attrValues(wire, 'many').includes('true'),
      kinds: attrValues(wire, 'kind'),
      enums: attrValues(wire, 'enum'),
    });
  }
  return types;
}

/** Word-bearing values of one wire, per the rule in the header comment. */
function indexWire(wire, slotIndex, shardId, addVocab, addTokens) {
  const spec = slotIndex.get(wire.type);
  if (wire.type === 'core.word') {
    for (const text of attrValues(wire, 'text')) {
      addVocab(text, shardId);
      addTokens(text, shardId);
    }
    return;
  }
  if (!spec) return;
  for (const slot of spec.slots) {
    const values = attrValues(wire, slot.key);
    for (const value of values) {
      const text = String(value);
      const textual = !slot.kinds.length || slot.kinds.includes('string');
      if (slot.id) {
        addVocab(text, shardId);
        addTokens(text, shardId);
      } else if (slot.many && textual) {
        addVocab(text, shardId);
        addTokens(text, shardId);
      } else if (textual && /\?\s*$/.test(text)) {
        addTokens(text, shardId);
      }
    }
  }
}

function normalizeTerm(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/^[^a-z0-9]+/, '')
    .replace(/[^a-z0-9]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensOf(value) {
  return normalizeTerm(value)
    .split(/[^a-z0-9']+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter((t) => t.length >= 2 && !STOP.has(t) && /[a-z]/.test(t));
}

function identityKeys(wires, slotIndex) {
  const keys = new Set();
  for (const wire of wires) {
    const spec = slotIndex.get(wire.type);
    if (!spec) continue;
    for (const slot of spec.slots) {
      if (!slot.id) continue;
      for (const value of attrValues(wire, slot.key)) keys.add(String(value).toLowerCase());
    }
  }
  return [...keys].sort();
}

function indexedFields(slotIndex) {
  const out = {};
  for (const [type, spec] of slotIndex) {
    const ids = spec.slots.filter((s) => s.id).map((s) => s.key);
    if (ids.length) out[type] = ids;
  }
  return out;
}

/** --- WORLD.md -------------------------------------------------------------- */

function worldDoc({ world, domain, schema, catalog, vocab, shardSummaries, factWires, wordWires }) {
  const typeSpecs = indexSlots(parseSop(schema.text));
  const lines = [];
  lines.push(`# ${world}`, '');
  lines.push(`${factWires} facts and ${wordWires} word wires in ${shardSummaries.length} shards, exported from the local`);
  lines.push(`domain \`${domain}\` of sop-to-action and written in SOP Lang only. The values are imported data, not`);
  lines.push("written by hand here: each shard's header names its source, its licence and the script that produced");
  lines.push('it, and every fact carries `core.source="<source> <version>"`.', '');
  lines.push('## What it knows', '');
  for (const [type, spec] of typeSpecs) {
    const identity = spec.slots.filter((s) => s.id).map((s) => `\`${s.key}\``);
    lines.push(`- \`${type}\`${identity.length ? ` (identity ${identity.join(', ')})` : ''}:`);
    for (const slot of spec.slots) {
      const flags = [];
      if (slot.many) flags.push('many');
      if (slot.enums.length) flags.push(`one of ${slot.enums.map((e) => `\`${e}\``).join(', ')}`);
      else if (slot.kinds.length) flags.push(slot.kinds.join('/'));
      lines.push(`  \`${slot.key}\`${flags.length ? ` (${flags.join('; ')})` : ''}.`);
    }
    lines.push('');
  }
  lines.push('## Shards', '');
  for (const shard of shardSummaries) {
    lines.push(`- \`${shard.id}\`: ${shard.wires} wires${shard.keys.length ? `, ${shard.keys.length} keys` : ''}; licence ${shard.license}.`);
  }
  lines.push('');
  lines.push('## Sources and licence', '');
  lines.push(`- sources: ${catalog.sources.length ? catalog.sources.join(', ') : 'none stated'}`);
  lines.push(`- licences: ${catalog.licenses.length ? catalog.licenses.join(', ') : 'none stated'}`);
  lines.push(`- generated by: \`tools/export-to-skw.mjs\` (sop-to-action), from the domain \`${domain}\`; each shard keeps the script that imported it.`);
  lines.push('');
  lines.push('## Counts', '');
  lines.push(`- wires: ${factWires} facts + ${wordWires} words`);
  lines.push(`- shards: ${shardSummaries.length}`);
  lines.push(`- vocabulary entries: ${Object.keys(vocab).length}`);
  lines.push(`- types: ${catalog.exports.length}, slots: ${parseSop(schema.text).filter((w) => w.type === 'core.slot').length}`);
  lines.push('');
  lines.push('## How a host reads it', '');
  lines.push('- load `schema.sop`, then any shard: ids are fully qualified (`@<world>.<type>.<slug>`), so a module loaded through');
  lines.push(`  \`imports=\` never clashes with the host's ids; the module imports \`${SKW_BASE_MODULE}\` for the \`named=\` annotation.`);
  lines.push('- rules and joins live in `schema.sop`; shards hold instances only.');
  lines.push('- `vocab.json` (beside the world) maps a word to the shards that mention it; `catalog.json` is the world entry to');
  lines.push('  merge into the SKW catalog.');
  return `${lines.join('\n')}\n`;
}

/** --- CLI ------------------------------------------------------------------- */

export function parseExportArgs(argv) {
  const options = { domain: null, outDir: DEFAULT_OUT, root: REPO_ROOT };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out') options.outDir = argv[++i];
    else if (arg === '--root') options.root = resolve(argv[++i]);
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (!arg.startsWith('--') && options.domain === null) options.domain = arg;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

function main() {
  let options;
  try {
    options = parseExportArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
  if (options.help || !options.domain) {
    console.log('usage: node tools/export-to-skw.mjs <domain> [--out build/skw] [--root .]');
    console.log('  <domain>          a directory under knowledge/knowledge with a schemas/w.s2a.<domain>.schema.sop');
    console.log(`  --out <dir>       where the world is written (default ${DEFAULT_OUT}/k.<domain>)`);
    console.log('  --root <dir>      project root to read from (default: this repository)');
    process.exit(options.help ? 0 : 2);
  }
  const summary = exportDomainToSkw(options);
  console.log(`world:       ${summary.world}`);
  console.log(`out:         ${summary.relativeOutDir || summary.outDir}`);
  console.log(`schema:      ${summary.world}/schema.sop (${summary.types.length} types, ${summary.slots} slots)`);
  console.log(`shards:      ${summary.shards.length} (${summary.shards.map((s) => s.id.split('/').pop()).join(', ')})`);
  console.log(`wires:       ${summary.factWires} facts + ${summary.wordWires} words`);
  console.log(`vocab:       ${summary.vocabEntries} words`);
  console.log(`sources:     ${summarizeSources(summary.catalog.sources)}`);
  console.log(`licences:    ${summary.catalog.licenses.join(', ') || 'none'}`);
  console.log('validated:   exported wires load against the exported schema');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`export failed: ${err.message}`);
    process.exit(1);
  }
}
