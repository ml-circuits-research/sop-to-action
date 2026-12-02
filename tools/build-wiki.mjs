#!/usr/bin/env node
/**
 * tools/build-wiki.mjs — generate the static HTML wiki in `docs/wiki/` from the REPO DATA.
 *
 *   node tools/build-wiki.mjs            # write docs/wiki/ (17 pages + style.css)
 *   node tools/build-wiki.mjs --check    # build into a temp dir and run the link check only
 *
 * Nothing here is hand-maintained prose about the system: every schema slot, every decision-table
 * rule, every op, every intent pattern, every discourse pattern/constraint, every preference key
 * and every knowledge shard count is read from the files themselves (schemas/*.sop,
 * knowledge/**, eval/**, package.json) through `src/core/sop.mjs`. Regenerating after a data change
 * is the whole maintenance story: `npm run wiki:build`.
 *
 * The build FAILS (exit code 1) on a broken internal link or a missing anchor, so a page that
 * points at a type/op that no longer exists can never be committed silently.
 *
 * Zero dependencies, Node >= 20, ESM. Deterministic: the only timestamp in the output is the
 * "generated at" line in the footer.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, mkdtempSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop, readVal } from '../src/core/sop.mjs';
import { KNOWLEDGE_ROOT, countSopText, formatTypes, inventoryTree } from './wire-inventory.mjs';
import { LANGS, getLang, narrativeReport, resetUsage, setLang, t, tn, ui } from './wiki-strings.mjs';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT_DIR = join(REPO_ROOT, 'docs', 'wiki');
const INDEX_HTML = join(REPO_ROOT, 'docs', 'index.html');
const GENERATED_AT = new Date().toISOString();

const SCHEMA_DIR = join(REPO_ROOT, 'schemas');
const OPS_FILE = join(REPO_ROOT, 'knowledge', 'tools', 'ops.sop');
const CUES_FILE = join(REPO_ROOT, 'knowledge', 'knowledge', 'lexicon', 'cues.sop');
const WSD_SENSES_FILE = join(REPO_ROOT, 'knowledge', 'knowledge', 'lexicon', 'wsd-senses.sop');
const TOPIC_BRIDGES_FILE = join(REPO_ROOT, 'knowledge', 'knowledge', 'bridges', 'topics.sop');
const DISCOURSE_PATTERNS_FILE = join(REPO_ROOT, 'knowledge', 'rules', 'discourse', 'patterns.sop');
const RULES_DIR = join(REPO_ROOT, 'knowledge', 'rules');
const PREFS_DIR = join(REPO_ROOT, 'knowledge', 'preferences');
const STRATEGY_DIR = join(REPO_ROOT, 'src', 'strategies');
const EVAL_DIR = join(REPO_ROOT, 'eval');
const TOOLS_DIR = join(REPO_ROOT, 'tools');

const STRATEGIES = ['decision-table', 'beam-kernel', 'horn-regression', 'guided-synthesis', 'episodic-qud'];
const PHASE_ORDER = ['bind', 'interpret', 'plan', 'solve', 'replan', 'compose', 'realize'];

// ---------------------------------------------------------------------------------------------
// Small HTML helpers (everything that comes from data goes through esc()).
// ---------------------------------------------------------------------------------------------
function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const E = esc;

/** `<code>` span for a wire name, type, key or path. */
function c(value) {
  return `<code>${esc(value)}</code>`;
}

function table(headers, rows, { cls = '', caption = '' } = {}) {
  const head = `<tr>${headers.map((h) => `<th>${t(h)}</th>`).join('')}</tr>`;
  const body = rows.map((r) => `<tr>${r.map((cell) => `<td>${cell === undefined || cell === null ? '' : t(cell)}</td>`).join('')}</tr>`).join('');
  const cap = caption ? `<caption>${t(caption)}</caption>` : '';
  return `<div class="tw"><table${cls ? ` class="${esc(cls)}"` : ''}>${cap}<thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

function ul(items) {
  return `<ul>${items.map((i) => `<li>${t(i)}</li>`).join('')}</ul>`;
}

function ol(items) {
  return `<ol>${items.map((i) => `<li>${t(i)}</li>`).join('')}</ol>`;
}

function pre(text) {
  return `<pre><code>${esc(text)}</code></pre>`;
}

/** The mandatory "source" line under every section, so a reader can audit the claim. */
function src(paths) {
  const list = Array.isArray(paths) ? paths : [paths];
  return `<p class="src">${ui('srcPrefix')} ${list.map((p) => c(p)).join(', ')}</p>`;
}

function h2(text, id = null) {
  return `<h2${id ? ` id="${esc(id)}"` : ''}>${t(text)}</h2>`;
}

function h3(text, id = null) {
  return `<h3${id ? ` id="${esc(id)}"` : ''}>${t(text)}</h3>`;
}

function p(text) {
  return `<p>${t(text)}</p>`;
}

function note(text) {
  return `<div class="note">${t(text)}</div>`;
}

function pill(text, kind = '') {
  return `<span class="pill${kind ? ` ${esc(kind)}` : ''}">${esc(text)}</span>`;
}

/** Link to another wiki page (and optionally an anchor inside it). */
function wiki(page, text = null, frag = null) {
  return `<a href="${esc(page)}${frag ? `#${esc(frag)}` : ''}">${text === null ? esc(page) : text}</a>`;
}

/** Link to a schema type row in schemas.html. */
function typeLink(type) {
  return `<a href="schemas.html#type-${esc(type)}">${c(type)}</a>`;
}

/** Link to an op row in tools.html. */
function opLink(op) {
  return `<a href="tools.html#op-${esc(op)}">${c(op)}</a>`;
}

/** Link to a strategy page. */
function strategyLink(name) {
  return `<a href="strategy-${esc(name)}.html">${c(name)}</a>`;
}

function readText(absPath) {
  return readFileSync(absPath, 'utf8');
}

function listFiles(dir, predicate = (name) => name.endsWith('.sop')) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.') && predicate(name) && statSync(join(dir, name)).isFile())
    .sort()
    .map((name) => join(dir, name));
}

function readSop(absPath) {
  return parseSop(readText(absPath));
}

function rel(absPath) {
  return relative(REPO_ROOT, absPath).replace(/\\/g, '/');
}

function yesNo(value) {
  if (value === true || value === 'true') return ui('yes');
  if (value === false || value === 'false') return ui('no');
  return value ?? '—';
}

function n(value) {
  return Number(value).toLocaleString('en-US');
}

function joinOr(values, map = (v) => esc(v)) {
  return values.length ? values.map(map).join(', ') : '<span class="muted">—</span>';
}

function codeList(values) {
  return values.length ? values.map((v) => c(v)).join(' ') : '<span class="muted">—</span>';
}

/** First `/** … *\/` doc comment that directly precedes `export class` in a source file. */
function classDocComment(absPath) {
  const text = readText(absPath);
  const matches = [...text.matchAll(/\/\*\*([\s\S]*?)\*\/\s*export\s+class\s+(\w+)/g)];
  if (!matches.length) return null;
  const last = matches[matches.length - 1];
  const body = last[1]
    .split('\n')
    .map((line) => line.replace(/^\s*\*\s?/, '').replace(/\s+$/, ''))
    .filter((line) => line.length);
  return { className: last[2], lines: body };
}

/** The top-of-file `/** … *\/` comment of a tool/script, as cleaned lines. */
function fileDocComment(absPath) {
  const text = readText(absPath);
  const m = text.match(/^\s*\/\*\*([\s\S]*?)\*\//);
  if (!m) return null;
  return m[1]
    .split('\n')
    .map((line) => line.replace(/^\s*\*\s?/, '').replace(/\s+$/, ''))
    .filter((line) => line.length);
}

/** Leading `#` comment lines of a `.sop` file (the SKW shard header block). */
function leadingComments(absPath, maxLines = 12) {
  const out = [];
  for (const line of readText(absPath).split('\n').slice(0, maxLines)) {
    if (line.startsWith('#')) out.push(line.replace(/^#\s?/, ''));
    else if (line.trim() === '') continue;
    else break;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Data loaders — every page is generated from these.
// ---------------------------------------------------------------------------------------------

/** Every schema file: module wire, every core.type, every core.slot with ALL its keys. */
function loadSchemas() {
  const files = listFiles(SCHEMA_DIR);
  return files.map((absPath) => {
    const wires = readSop(absPath);
    const moduleWire = wires.find((w) => w.type === 'core.module') || null;
    const types = [];
    const byName = new Map();
    for (const w of wires) {
      if (w.type !== 'core.type') continue;
      const name = attrFirst(w, 'of');
      const type = { name, closed: attrFirst(w, 'closed'), slots: [], wireId: w.id };
      types.push(type);
      byName.set(name, type);
    }
    for (const w of wires) {
      if (w.type !== 'core.slot') continue;
      const parent = byName.get(attrFirst(w, 'of'));
      const slot = {
        key: attrFirst(w, 'key'),
        of: attrFirst(w, 'of'),
        kinds: attrValues(w, 'kind'),
        enums: attrValues(w, 'enum'),
        id: attrFirst(w, 'id'),
        required: attrFirst(w, 'required'),
        present: attrFirst(w, 'present'),
        many: attrFirst(w, 'many'),
        prefix: attrFirst(w, 'prefix'),
        def: attrFirst(w, 'default'),
        min: attrFirst(w, 'min'),
        max: attrFirst(w, 'max'),
        type: attrFirst(w, 'type'),
        by: attrFirst(w, 'by'),
        extra: Object.keys(w.attrs).filter((k) => !['of', 'key', 'kind', 'enum', 'id', 'required', 'present', 'many', 'prefix', 'default', 'min', 'max', 'type', 'by'].includes(k)),
      };
      if (parent) parent.slots.push(slot);
    }
    return {
      file: basename(absPath),
      path: rel(absPath),
      wires: wires.length,
      module: moduleWire
        ? {
          name: attrFirst(moduleWire, 'name'),
          version: attrFirst(moduleWire, 'version'),
          exports: attrValues(moduleWire, 'exports'),
          imports: attrValues(moduleWire, 'imports'),
        }
        : null,
      types,
    };
  });
}

/** The op registry catalog: knowledge/tools/ops.sop (one op.decl wire per op). */
function loadOps() {
  const wires = readSop(OPS_FILE);
  return wires
    .filter((w) => w.type === 'op.decl')
    .map((w) => {
      const args = {};
      for (const key of Object.keys(w.attrs)) {
        if (!key.startsWith('arg.')) continue;
        args[key.slice(4)] = attrValues(w, key);
      }
      return {
        name: attrFirst(w, 'name'),
        phase: attrFirst(w, 'phase'),
        pure: attrFirst(w, 'pure'),
        reads: attrValues(w, 'reads'),
        writes: attrValues(w, 'writes'),
        args,
        summary: attrFirst(w, 'summary'),
        wireId: w.id,
      };
    })
    .sort((a, b) => {
      const pa = PHASE_ORDER.indexOf(a.phase);
      const pb = PHASE_ORDER.indexOf(b.phase);
      return pa - pb || a.name.localeCompare(b.name);
    });
}

/** Live registry keys from src/rewriters/index.mjs, for the parity note (never a hardcoded list). */
async function loadRegistryKeys() {
  try {
    const mod = await import(new URL('../src/rewriters/index.mjs', import.meta.url));
    return Object.keys(mod.createRewriterRegistry()).sort();
  } catch (err) {
    return { error: err.message };
  }
}

function parseMatcher(w) {
  const f = {};
  const not = {};
  const min = {};
  const max = {};
  const args = {};
  for (const key of Object.keys(w.attrs || {})) {
    const vals = attrValues(w, key);
    if (key.startsWith('f.')) f[key.slice(2)] = vals;
    else if (key.startsWith('not.')) not[key.slice(4)] = vals;
    else if (key.startsWith('min.')) min[key.slice(4)] = Number(vals[0]);
    else if (key.startsWith('max.')) max[key.slice(4)] = Number(vals[0]);
    else if (key.startsWith('arg.')) args[key.slice(4)] = vals;
  }
  return { f, not, min, max, args };
}

/** Decision table: dt.group + dt.rule, conditions decoded (f./not./min./max.) and ops with args. */
function loadDecisionTable() {
  const path = join(RULES_DIR, 'decision-table', 'tables.sop');
  const wires = readSop(path);
  const groups = [];
  const rules = [];
  for (const w of wires) {
    if (w.type === 'dt.group') {
      groups.push({
        id: w.id,
        name: attrFirst(w, 'name'),
        phase: attrFirst(w, 'phase'),
        policy: attrFirst(w, 'policy', 'first_match'),
        priority: Number(attrFirst(w, 'priority', 50)),
        preOps: attrValues(w, 'pre_op'),
        postOps: attrValues(w, 'post_op'),
        matcher: parseMatcher(w),
      });
    } else if (w.type === 'dt.rule') {
      rules.push({
        id: w.id,
        group: attrFirst(w, 'group'),
        name: attrFirst(w, 'name'),
        priority: Number(attrFirst(w, 'priority', 50)),
        weight: Number(attrFirst(w, 'weight', 1)),
        ops: attrValues(w, 'op'),
        matcher: parseMatcher(w),
      });
    }
  }
  return { path: rel(path), groups, rules, wires: wires.length };
}

function loadWireFile(absPath) {
  return readSop(absPath).map((w) => ({ ...w }));
}

/** Beam kernel: beam.rule + discourse.constraint (rule_kind dialect) + pref.weight. */
function loadBeam() {
  const path = join(RULES_DIR, 'beam-kernel', 'refinements.sop');
  const wires = readSop(path);
  return {
    path: rel(path),
    rules: wires.filter((w) => w.type === 'beam.rule'),
    constraints: wires.filter((w) => w.type === 'discourse.constraint'),
    prefs: wires.filter((w) => w.type === 'pref.weight'),
  };
}

function loadHorn() {
  const path = join(RULES_DIR, 'horn-regression', 'rules.sop');
  const wires = readSop(path);
  return { path: rel(path), rules: wires.filter((w) => w.type === 'horn.rule') };
}

/** The ensemble's DATA: knowledge/rules/ensemble/{members,policy}.sop. */
function loadEnsemble() {
  const readFile = (name) => {
    const path = join(RULES_DIR, 'ensemble', `${name}.sop`);
    if (!existsSync(path)) return { path: rel(path), exists: false, wires: [] };
    return { path: rel(path), exists: true, wires: readSop(path) };
  };
  const members = readFile('members');
  const policy = readFile('policy');
  return {
    members: { ...members, entries: members.wires.filter((w) => w.type === 'ensemble.member') },
    policy: { ...policy, entries: policy.wires.filter((w) => w.type === 'ensemble.policy') },
  };
}

/** A rule file that is currently a comment-only placeholder. */
function loadPlaceholderRules(strategy) {
  const path = join(RULES_DIR, strategy, 'rules.sop');
  if (!existsSync(path)) return { path: rel(path), exists: false, wires: 0, comments: [] };
  const wires = readSop(path);
  return { path: rel(path), exists: true, wires: wires.length, comments: leadingComments(path, 40) };
}

/** Intent taxonomy: knowledge/rules/intent/patterns.sop. */
function loadIntentPatterns() {
  const path = join(RULES_DIR, 'intent', 'patterns.sop');
  const wires = readSop(path);
  return {
    path: rel(path),
    patterns: wires
      .filter((w) => w.type === 'intent.pattern')
      .map((w) => {
        const args = {};
        for (const key of Object.keys(w.attrs)) {
          if (key.startsWith('arg.')) args[key.slice(4)] = attrValues(w, key);
        }
        return {
          id: w.id,
          name: attrFirst(w, 'name'),
          kind: attrFirst(w, 'kind'),
          whenCue: attrValues(w, 'when.cue'),
          whenSyntax: attrValues(w, 'when.syntax'),
          whenFeature: attrValues(w, 'when.feature'),
          notCue: attrValues(w, 'not.cue'),
          notSyntax: attrValues(w, 'not.syntax'),
          notFeature: attrValues(w, 'not.feature'),
          target: attrFirst(w, 'target'),
          priority: Number(attrFirst(w, 'priority', 50)),
          fallback: attrFirst(w, 'fallback') === 'true',
          args,
        };
      })
      .sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name)),
  };
}

/** Cue phrases: knowledge/knowledge/lexicon/cues.sop, grouped by the feature their `means=` names. */
function loadCues() {
  const path = CUES_FILE;
  const wires = readSop(path).filter((w) => w.type === 'core.word');
  const byMeans = new Map();
  const aliases = [];
  for (const w of wires) {
    const means = attrFirst(w, 'means');
    const texts = attrValues(w, 'text');
    const source = attrFirst(w, 'core.source');
    if (!means) {
      aliases.push({ id: w.id, texts, of: attrFirst(w, 'of'), source });
      continue;
    }
    const value = String(means).replace(/^s2a\.(intent|claim)\./, '');
    if (!byMeans.has(value)) byMeans.set(value, { value, means, phrases: [], sources: new Set(), wireIds: [], namespace: String(means).split('.')[1] });
    const entry = byMeans.get(value);
    entry.phrases.push(...texts);
    entry.wireIds.push(w.id);
    if (source) entry.sources.add(source);
  }
  return { path: rel(path), groups: [...byMeans.values()], aliases, wireCount: wires.length };
}

/** Discourse realization patterns: knowledge/rules/discourse/patterns.sop. */
function loadDiscoursePatterns() {
  const path = DISCOURSE_PATTERNS_FILE;
  const wires = readSop(path);
  return {
    path: rel(path),
    patterns: wires
      .filter((w) => w.type === 'discourse.pattern')
      .map((w) => ({
        id: w.id,
        move: attrFirst(w, 'move'),
        weight: Number(attrFirst(w, 'weight', 1)),
        tone: attrFirst(w, 'tone'),
        when: attrFirst(w, 'when'),
        text: attrFirst(w, 'text'),
      })),
  };
}

/** Discourse constraints: knowledge/rules/discourse/constraints.sop (the reply policy). */
function loadDiscourseConstraints() {
  const path = join(RULES_DIR, 'discourse', 'constraints.sop');
  const wires = readSop(path);
  return {
    path: rel(path),
    constraints: wires.filter((w) => w.type === 'discourse.constraint').map((w) => {
      const read = (key) => attrValues(w, key);
      return {
        id: w.id,
        name: attrFirst(w, 'name'),
        action: attrFirst(w, 'action'),
        scope: attrFirst(w, 'scope'),
        matchBy: attrFirst(w, 'match_by'),
        window: read('window'),
        threshold: read('threshold'),
        onHit: attrFirst(w, 'on_hit'),
        unless: read('unless'),
        except: read('except'),
        allowKind: read('allow_kind'),
        whenIntent: read('when_intent'),
        whenIntentArg: read('when_intent_arg'),
        unlessIntent: read('unless_intent'),
        whenEmpty: attrFirst(w, 'when_empty'),
        emitMove: attrFirst(w, 'emit_move'),
        emitKind: attrFirst(w, 'emit_kind'),
        priority: Number(attrFirst(w, 'priority', 50)),
        keys: Object.keys(w.attrs).sort(),
      };
    }),
  };
}

/** Preference wires: every `.sop` file in knowledge/preferences/. */
function loadPreferences() {
  return listFiles(PREFS_DIR).map((absPath) => ({
    path: rel(absPath),
    wires: readSop(absPath)
      .filter((w) => w.type === 'agent.pref')
      .map((w) => ({
        id: w.id,
        keys: Object.entries(w.attrs)
          .filter(([key]) => !key.startsWith('core.'))
          .map(([key, vals]) => ({ key, values: vals.map((raw) => readVal(raw).v) })),
      })),
  }));
}

/** Retrieval salience policy: knowledge/rules/retrieval/salience.sop. */
function loadSalience() {
  const path = join(RULES_DIR, 'retrieval', 'salience.sop');
  return {
    path: rel(path),
    rules: readSop(path).filter((w) => w.type === 'salience.rule'),
  };
}

/** The engine's own data files (op catalog, cue lexicon, WSD senses, topic bridges, discourse patterns). */
function loadWorlds() {
  return [OPS_FILE, CUES_FILE, WSD_SENSES_FILE, TOPIC_BRIDGES_FILE, DISCOURSE_PATTERNS_FILE]
    .filter((absPath) => existsSync(absPath)).map((absPath) => {
    const counts = countSopText(readText(absPath));
    return {
      file: basename(absPath),
      path: rel(absPath),
      lines: counts.lines,
      wires: counts.wires,
      types: [...counts.types.entries()].sort((a, b) => b[1] - a[1]),
    };
  });
}

/** Eval metric policies: knowledge/rules/eval/*.sop. */
function loadMetricPolicies() {
  return listFiles(join(RULES_DIR, 'eval')).map((absPath) => {
    const wires = readSop(absPath);
    const params = [];
    for (const w of wires) {
      for (const key of Object.keys(w.attrs)) {
        if (!key.startsWith('param.')) continue;
        params.push({ wire: attrFirst(w, 'name'), key: key.slice(6), value: attrValues(w, key) });
      }
    }
    return {
      path: rel(absPath),
      wires,
      policies: wires.filter((w) => w.type.startsWith('eval.')),
      params,
      comments: leadingComments(absPath, 60),
    };
  });
}

/** The knowledge tree inventory (reuses tools/wire-inventory.mjs, no duplicated counting). */
function loadKnowledge() {
  const inventory = inventoryTree(KNOWLEDGE_ROOT);
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) { walk(abs); continue; }
      if (entry.name.endsWith('.sop')) files.push(abs);
    }
  };
  walk(KNOWLEDGE_ROOT);
  const shards = files.map((absPath) => {
    const text = readText(absPath);
    const lines = text.split('\n');
    if (lines.length && lines[lines.length - 1] === '') lines.pop();
    const header = leadingComments(absPath, 10);
    const pick = (label) => {
      const line = header.find((h) => h.toLowerCase().startsWith(label));
      return line ? line.slice(line.indexOf(':') + 1).trim() : null;
    };
    return {
      path: rel(absPath),
      lines: lines.length,
      wires: lines.filter((l) => l.startsWith('@')).length,
      sources: pick('sources'),
      license: pick('license'),
      script: pick('script'),
      named: header.find((h) => h.toLowerCase().startsWith('named=')) || null,
    };
  });
  const maxLines = shards.reduce((m, s) => Math.max(m, s.lines), 0);
  const totalLines = shards.reduce((m, s) => m + s.lines, 0);
  return { inventory, shards, maxLines, totalLines, fileCount: shards.length };
}

/** Chat eval cases on disk (cases/ = curated, cases-draft/ = proposed). */
function loadEvalCases() {
  const read = (dir) => {
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((name) => statSync(join(dir, name)).isDirectory() && !name.startsWith('.'))
      .sort()
      .map((name) => {
        const chat = join(dir, name, 'chat.md');
        const expected = join(dir, name, 'expected.md');
        const turns = existsSync(chat)
          ? readText(chat).split('\n').filter((l) => /^\d+\s*:/.test(l.trim())).length
          : 0;
        const checks = existsSync(expected)
          ? readText(expected).split('\n').filter((l) => /^-\s*turn\s+\d+/i.test(l.trim())).length
          : 0;
        return { id: name, dir: rel(dir), chat: existsSync(chat) ? rel(chat) : null, expected: existsSync(expected) ? rel(expected) : null, turns, checks };
      });
  };
  return { curated: read(join(EVAL_DIR, 'cases')), draft: read(join(EVAL_DIR, 'cases-draft')) };
}

/** The last chat-eval run (machine + human readable), if the runner has produced one. */
function loadEvalRun() {
  const jsonPath = join(EVAL_DIR, 'last-run.json');
  const mdPath = join(EVAL_DIR, 'last-run.md');
  let json = null;
  if (existsSync(jsonPath)) {
    try { json = JSON.parse(readText(jsonPath)); } catch { json = null; }
  }
  return {
    json,
    md: existsSync(mdPath) ? readText(mdPath) : null,
    jsonPath: rel(jsonPath),
    mdPath: rel(mdPath),
    judgeTasks: existsSync(join(EVAL_DIR, 'judge', 'tasks'))
      ? readdirSync(join(EVAL_DIR, 'judge', 'tasks')).filter((f) => f.endsWith('.md')).sort()
      : [],
    judgeScores: existsSync(join(EVAL_DIR, 'judge', 'scores.json')) ? rel(join(EVAL_DIR, 'judge', 'scores.json')) : null,
  };
}

/** The intent eval report (Markdown table) from eval/intent/last-run.md. */
function loadIntentEval() {
  const mdPath = join(EVAL_DIR, 'intent', 'last-run.md');
  if (!existsSync(mdPath)) return { mdPath: rel(mdPath), exists: false, rows: [], run: null, cases: [] };
  const text = readText(mdPath);
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length !== 4 || /^-+$/.test(cells[0].replace(/[:*]/g, '')) || cells[0] === 'Group') continue;
    rows.push({ group: cells[0].replace(/\*\*/g, ''), pass: cells[1], total: cells[2], rate: cells[3] });
  }
  const casesDir = join(EVAL_DIR, 'intent', 'cases');
  return {
    mdPath: rel(mdPath),
    exists: true,
    rows,
    run: (text.match(/^Run:.*$/m) || [null])[0],
    cases: existsSync(casesDir) ? readdirSync(casesDir).filter((f) => f.endsWith('.md')).sort() : [],
  };
}

/** CLI surface: slash commands, flags and the usage line, parsed from demo-chat/cli.mjs. */
function loadCli() {
  const path = join(REPO_ROOT, 'demo-chat', 'cli.mjs');
  const text = readText(path);
  const commands = [...new Set([...text.matchAll(/cmd === '(\/[a-z]+)'/g)].map((m) => m[1]))].sort();
  const shortcuts = [...text.matchAll(/\['(\/[a-z0-9]+)', '([a-z-]+)'\]/g)].map((m) => ({ command: m[1], strategy: m[2] }));
  const flags = [...new Set([...text.matchAll(/a === '(--?[a-z]+)'/g)].map((m) => m[1]))].sort();
  const usage = (text.match(/Usage: node demo-chat\/cli\.mjs [^`]*/) || [null])[0];
  const evalPath = (text.match(/new URL\('\.\.\/([^']+)'/) || [null, 'eval/last-run.json'])[1];
  return { path: rel(path), commands, shortcuts, flags, usage, evalPath };
}

/** npm scripts (package.json is read, never written). */
function loadPackage() {
  const pkg = JSON.parse(readText(join(REPO_ROOT, 'package.json')));
  return { path: 'package.json', scripts: pkg.scripts || {}, engines: pkg.engines || {} };
}

/** Tool scripts shipped in tools/ (their own header comment is the documentation). */
function loadToolScripts() {
  return listFiles(TOOLS_DIR, (name) => name.endsWith('.mjs') || name.endsWith('.py')).map((absPath) => ({
    name: basename(absPath),
    path: rel(absPath),
    doc: fileDocComment(absPath),
  }));
}

/** The quality/design documents the wiki cross-links, with an honest existence flag. */
function probeDocs() {
  const paths = {
    failureAnalysis: 'docs/quality/failure-analysis-2026-12-01.md',
    naturalness: 'docs/quality/naturalness-generalization-agy.md',
    vsaMetrics: 'docs/design/vsa-metrics.md',
    fluencyMetrics: 'docs/design/fluency-metrics.md',
    planRefinement: 'docs/design/plan-refinement-agy.md',
    intentLayer: 'docs/design/intent-layer.md',
    chatTool: 'docs/design/agy-chattool-design-review.md',
    noLlmMetrics: 'docs/design/no-llm-metrics-agy.md',
    attention: 'docs/design/attention.md',
    phaseB: 'docs/design/phase-b-common-reply.md',
    docsIndex: 'docs/index.html',
    evalReadme: 'eval/README.md',
    evalIntentReadme: 'eval/intent/README.md',
    demoReadme: 'demo-chat/README.md',
    proposal: 'vision/proposal.md',
  };
  const out = {};
  for (const [key, value] of Object.entries(paths)) out[key] = { path: value, exists: existsSync(join(REPO_ROOT, value)) };
  return out;
}

/** The 12-ish failure classes recorded in the quality doc; parsed when the doc is present. */
function loadFailureClasses(docs) {
  if (!docs.failureAnalysis.exists) return { exists: false, classes: [], path: docs.failureAnalysis.path };
  const text = readText(join(REPO_ROOT, docs.failureAnalysis.path));
  const lines = text.split('\n');
  const classes = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^#{2,4}\s+(.*)$/);
    if (!m) continue;
    const heading = m[1].trim();
    const body = [];
    for (let j = i + 1; j < lines.length && !/^#{2,4}\s/.test(lines[j]); j++) {
      if (lines[j].trim()) body.push(lines[j].trim());
      if (body.join(' ').length > 400) break;
    }
    classes.push({ heading, body: body.join(' ') });
  }
  return { exists: true, classes, path: docs.failureAnalysis.path };
}

// ---------------------------------------------------------------------------------------------
// Shared styling (mobile-first: single column + top bar; sidebar from 900px up).
// ---------------------------------------------------------------------------------------------
const CSS = `:root {
  --bg: #0f1115; --panel: #171a21; --panel2: #1d212b; --text: #d7dce5; --muted: #8b93a5;
  --accent: #7aa2f7; --accent2: #9ece6a; --warn: #e0af68; --border: #2a2f3c; --code-bg: #12151c;
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); }
body { font: 16px/1.62 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; -webkit-text-size-adjust: 100%; }
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
code, pre, .mono { font-family: var(--mono); }
code { font-size: .87em; background: var(--code-bg); border: 1px solid var(--border); border-radius: 5px; padding: .08em .32em; overflow-wrap: break-word; }
pre { background: var(--code-bg); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; overflow-x: auto; margin: 1em 0; }
pre code { background: none; border: none; padding: 0; font-size: .84em; line-height: 1.5; }

/* --- mobile top bar --- */
.topbar { position: sticky; top: 0; z-index: 30; display: flex; align-items: center; gap: 10px;
  background: var(--panel); border-bottom: 1px solid var(--border); padding: 10px 12px; }
.topbar button { background: var(--panel2); color: var(--text); border: 1px solid var(--border);
  border-radius: 8px; padding: 7px 12px; font-size: 16px; line-height: 1; cursor: pointer; }
.topbar .crumb { font-size: 14px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* --- off-canvas sidebar (mobile-first: display:none by default = bulletproof) --- */
aside { display: none; position: fixed; top: 0; bottom: 0; left: 0; right: auto;
  width: 86%; max-width: 320px; z-index: 40;
  background: var(--panel); border-right: 1px solid var(--border); padding: 14px 12px 40px;
  overflow-y: auto; box-shadow: 0 0 40px rgba(0,0,0,.55); }
aside.open { display: block; }
#backdrop { position: fixed; top: 0; right: 0; bottom: 0; left: 0; background: #000a; z-index: 35; display: none; }
#backdrop.show { display: block; }
.backlink { display: inline-flex; align-items: center; gap: 4px; margin: 2px 6px 12px; font-size: 13px;
  color: var(--accent); text-decoration: none; }
.backlink:hover { text-decoration: underline; }
.brand { font-weight: 700; font-size: 16px; margin: 2px 6px 12px; }
.brand small { display: block; color: var(--muted); font-weight: 400; font-size: 12px; }
.group { margin: 14px 0 4px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); padding: 0 9px; }
nav a.item { display: block; padding: 8px 9px; margin: 2px 0; border-radius: 8px; color: var(--text);
  font-size: 14.5px; line-height: 1.35; border: 1px solid transparent; }
nav a.item:hover { background: var(--panel2); text-decoration: none; }
nav a.item.active { background: var(--panel2); border-color: var(--border); color: var(--accent); }
nav a.item small { display: block; color: var(--muted); font-size: 11.5px; margin-top: 1px; }

/* --- language pill (RO | EN), shared look with docs/index.html --- */
.lang { display: inline-flex; gap: 2px; border: 1px solid var(--border); border-radius: 999px;
  padding: 2px; background: var(--panel2); flex: 0 0 auto; }
.lang .on, .lang a { font-size: 11.5px; letter-spacing: .04em; padding: 3px 10px; border-radius: 999px;
  color: var(--muted); text-decoration: none; line-height: 1.4; }
.lang .on { background: var(--accent); color: #0f1115; font-weight: 700; }
.topbar .lang { margin-left: auto; }
.langrow { margin: 14px 0 0; padding: 0 6px; }
.docsback { margin: 12px 0 0; padding: 0 6px; font-size: 12.5px; }
.idnote { color: var(--muted); font-size: 12.5px; margin: .2em 0 1em; font-style: italic; }

main { padding: 18px 14px 70px; }
article { max-width: 940px; margin: 0 auto; }
h1 { font-size: 1.5em; line-height: 1.25; margin: .2em 0 .5em; border-bottom: 1px solid var(--border); padding-bottom: .35em; }
h2 { font-size: 1.2em; margin: 1.6em 0 .5em; color: #e8ecf4; }
h3 { font-size: 1.05em; margin: 1.4em 0 .4em; color: var(--accent2); }
h4 { font-size: .98em; margin: 1.1em 0 .3em; color: var(--muted); }
p, li { overflow-wrap: break-word; }
ul, ol { padding-left: 1.35em; }
li { margin: .25em 0; }
.lead { color: var(--muted); font-size: .96em; }

/* --- tables scroll horizontally on phones --- */
.tw { overflow-x: auto; -webkit-overflow-scrolling: touch; margin: .9em 0; border: 1px solid var(--border); border-radius: 10px; }
table { border-collapse: collapse; width: 100%; font-size: 14px; }
th, td { border-bottom: 1px solid var(--border); border-right: 1px solid var(--border); padding: 7px 9px; text-align: left; vertical-align: top; }
th:last-child, td:last-child { border-right: none; }
tr:last-child td { border-bottom: none; }
th { background: var(--panel2); font-size: 12.5px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); white-space: nowrap; }
tbody tr:nth-child(even) td { background: var(--panel); }
td code { white-space: nowrap; }
caption { caption-side: top; text-align: left; padding: 8px 9px; color: var(--muted); font-size: 12.5px; }

.src { color: var(--muted); font-size: 12.5px; margin: -.2em 0 1em; }
.note { border-left: 3px solid var(--accent); background: var(--panel); border-radius: 0 8px 8px 0; padding: .55em 12px; margin: 1em 0; font-size: .95em; }
.note.warn { border-left-color: var(--warn); }
.muted { color: var(--muted); }
.pill { display: inline-block; font-size: 11.5px; padding: 0 .5em; border-radius: 999px; border: 1px solid var(--border);
  background: var(--panel2); color: var(--muted); font-family: var(--mono); }
.pill.ok { color: var(--accent2); border-color: #2f4b2a; }
.pill.pending { color: var(--warn); border-color: #4b3f2a; }
footer { max-width: 940px; margin: 40px auto 0; padding-top: 14px; border-top: 1px solid var(--border);
  color: var(--muted); font-size: 12.5px; }
.grid { display: grid; gap: 10px; grid-template-columns: 1fr; }
.card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; }
.card b { color: #e8ecf4; }

@media (min-width: 1080px) {
  .topbar { display: none; }
  .layout { display: flex; align-items: flex-start; }
  aside { display: block; position: sticky; top: 0; transform: none; width: 300px; flex: 0 0 300px; height: 100vh;
    max-width: none; border-right: 1px solid var(--border); padding-top: 18px; }
  #backdrop { display: none !important; }
  main { flex: 1; min-width: 0; padding: 26px 30px 80px; }
  h1 { font-size: 1.7em; }
}
@media (min-width: 640px) { .grid.cols2 { grid-template-columns: 1fr 1fr; } }
`;

const NAV_SCRIPT = `<script>
(function () {
  var b = document.getElementById('navtoggle');
  var s = document.getElementById('sidebar');
  var k = document.getElementById('backdrop');
  var toggle = function (on) {
    s.classList.toggle('open', on);
    k.classList.toggle('show', on);
    if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
  };
  if (b) b.addEventListener('click', function () { toggle(!s.classList.contains('open')); });
  if (k) k.addEventListener('click', function () { toggle(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
})();
</script>`;

/* The language pill shares its choice with the hand-written viewer (docs/index.html) through
   localStorage('docs-lang'); the pill itself is a plain link so navigation works without JS. */
const LANG_SCRIPT = `<script>
(function () {
  var links = document.querySelectorAll('.lang a[data-lang]');
  for (var i = 0; i < links.length; i++) {
    links[i].addEventListener('click', function () {
      try { localStorage.setItem('docs-lang', this.getAttribute('data-lang')); } catch (e) {}
    });
  }
})();
</script>`;

// ---------------------------------------------------------------------------------------------
// The page registry (drives the nav AND the link check).
// ---------------------------------------------------------------------------------------------
function pageRegistry() {
  return [
    {
      group: 'Overview',
      items: [
        { file: 'index.html', title: 'Wiki hub', sub: 'what this is, live stats' },
        { file: 'pipeline.html', title: 'Concepts & phases', sub: 'how one turn travels' },
      ],
    },
    {
      group: 'Data & schemas',
      items: [
        { file: 'schemas.html', title: 'Schemas & wire types', sub: 'every slot, every enum' },
        { file: 'knowledge.html', title: 'Knowledge tree', sub: 'shards, counts, SKW export' },
        { file: 'preferences.html', title: 'Preferences', sub: 'agent.pref layers' },
      ],
    },
    {
      group: 'Strategies',
      items: [
        { file: 'strategies.html', title: 'All strategies', sub: '5 engines + the ensemble picker' },
        { file: 'strategy-ensemble.html', title: 'ensemble', sub: 'runs all five, picks one' },
        ...STRATEGIES.map((name) => ({
          file: `strategy-${name}.html`,
          title: name,
          sub: 'pipeline + rules',
        })),
      ],
    },
    {
      group: 'Interfaces',
      items: [
        { file: 'tools.html', title: 'Tools & ops', sub: 'op registry + CLI' },
        { file: 'intents.html', title: 'Intent taxonomy', sub: 'patterns + cue phrases' },
        { file: 'discourse.html', title: 'Discourse & style', sub: 'moves, constraints' },
      ],
    },
    {
      group: 'Quality',
      items: [
        { file: 'eval.html', title: 'Evaluation', sub: 'cases, auto-checks, metrics' },
        { file: 'quality.html', title: 'Failure classes', sub: 'defect → mechanism' },
        { file: 'roadmap.html', title: 'Roadmap', sub: 'planned work, honestly' },
      ],
    },
  ];
}

function shell({ registry, active, title, subtitle, body }) {
  const lang = getLang();
  const up = lang === 'ro' ? '../' : '';           // the RO mirror lives in docs/wiki/ro/
  const root = lang === 'ro' ? '../../' : '../';   // docs/index.html
  const langPill = LANGS.map((code) => (code === lang
    ? `<span class="on">${code.toUpperCase()}</span>`
    : `<a href="${esc(code === 'ro' ? `ro/${active}` : `../${active}`)}" data-lang="${esc(code)}">${code.toUpperCase()}</a>`)).join('');
  const nav = registry.map((group) => {
    const links = group.items.map((item) => {
      const isActive = item.file === active;
      return `<a class="item${isActive ? ' active' : ''}" href="${esc(item.file)}">${esc(t(item.title))}<small>${esc(t(item.sub || ''))}</small></a>`;
    }).join('');
    return `<div class="group">${esc(t(group.group))}</div>${links}`;
  }).join('');
  return `<!DOCTYPE html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)} — sop-to-action wiki</title>
<link rel="stylesheet" href="${esc(up)}style.css">
</head>
<body>
<header class="topbar">
  <button id="navtoggle" aria-label="${esc(ui('navAria'))}" aria-controls="sidebar" aria-expanded="false">
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>
  </button>
  <span class="crumb">${esc(title)}</span>
  <span class="lang" aria-label="${esc(ui('langSwitchAria'))}">${langPill}</span>
  <a class="backlink" href="${esc(root)}index.html">&#8592; ${esc(ui('allDocs'))}</a>
</header>
<div id="backdrop"></div>
<div class="layout">
  <aside id="sidebar">
    <div class="brand">${esc(ui('brand'))} <small>${esc(ui('brandSub'))}</small></div>
    <nav>${nav}</nav>
    <div class="docsback"><a href="${esc(root)}index.html">${esc(ui('allDocs'))}</a></div>
    <div class="langrow"><span class="lang" aria-label="${esc(ui('langSwitchAria'))}">${langPill}</span></div>
  </aside>
  <main>
    <article>
      <h1>${esc(title)}</h1>
      ${subtitle ? `<p class="lead">${subtitle}</p>` : ''}
      ${lang === 'ro' ? `<p class="idnote">${ui('identifiersNote')}</p>` : ''}
${body}
      <footer>
        ${ui('footer', { at: esc(GENERATED_AT), hub: wiki('index.html', t('wiki hub')) })}
      </footer>
    </article>
  </main>
</div>
${NAV_SCRIPT}
${LANG_SCRIPT}
</body>
</html>
`;
}

/** Condition cell text for a dt rule/group matcher (f./not./min./max. decoded). */
function matcherCell(matcher) {
  const parts = [];
  for (const [key, values] of Object.entries(matcher.f)) parts.push(`${c(`f.${key}`)}=${values.map((v) => esc(v)).join('|')}`);
  for (const [key, values] of Object.entries(matcher.not)) parts.push(`${c(`not.${key}`)}=${values.map((v) => esc(v)).join('|')}`);
  for (const [key, value] of Object.entries(matcher.min)) parts.push(`${c(`min.${key}`)}=${esc(value)}`);
  for (const [key, value] of Object.entries(matcher.max)) parts.push(`${c(`max.${key}`)}=${esc(value)}`);
  return parts.length ? parts.join(' ') : `<span class="muted">${t('no conditions (always matches)')}</span>`;
}

function opsWithArgs(ops, args) {
  if (!ops.length) return '<span class="muted">—</span>';
  return ops.map((op) => {
    const argBits = Object.entries(args || {})
      .map(([key, values]) => `${esc(key)}=${values.map((v) => esc(v)).join('|')}`)
      .join(' ');
    return `${opLink(op)}${argBits ? ` <span class="muted">${argBits}</span>` : ''}`;
  }).join('<br>');
}

// ---------------------------------------------------------------------------------------------
// Page: the hub
// ---------------------------------------------------------------------------------------------
function pageIndex(ctx) {
  const { schemas, ops, dt, knowledge, cases, evalRun, intentEval, registry } = ctx;
  const typeCount = schemas.reduce((acc, s) => acc + s.types.length, 0);
  const slotCount = schemas.reduce((acc, s) => acc + s.types.reduce((a, t) => a + t.slots.length, 0), 0);
  const total = knowledge.inventory.total;
  const curated = cases.curated.length;
  const draft = cases.draft.length;
  const intentTotal = intentEval.rows.find((r) => r.group === 'total');

  const stats = [
    ['Wire types (schemas)', n(typeCount), `across ${n(schemas.length)} schema files`],
    ['Slot keys (schemas)', n(slotCount), 'every key, enum and bound documented'],
    ['Registry ops', n(ops.length), 'one `op.decl` wire each in `knowledge/tools/ops.sop`'],
    ['Decision-table groups / rules', `${n(dt.groups.length)} / ${n(dt.rules.length)}`, '`knowledge/rules/decision-table/tables.sop`'],
    ['Intent patterns', n(ctx.intents.patterns.length), '`knowledge/rules/intent/patterns.sop`'],
    ['Cue phrases', n(ctx.cues.groups.reduce((a, g) => a + g.phrases.length, 0)), '`knowledge/knowledge/lexicon/cues.sop`'],
    ['Discourse patterns', n(ctx.discourse.patterns.length), '`knowledge/rules/discourse/patterns.sop`'],
    ['Discourse constraints', n(ctx.constraints.constraints.length), '`knowledge/rules/discourse/constraints.sop`'],
    ['Knowledge wires', n(total.wires), `${n(total.files)} `.concat('`.sop` files, ', n(total.lines), ' lines')],
    ['Chat eval cases', `${curated} curated + ${draft} draft`, '`eval/cases/`, `eval/cases-draft/`'],
    ['Intent eval', intentTotal ? `${intentTotal.pass}/${intentTotal.total} (${intentTotal.rate})` : 'no run', '`eval/intent/last-run.md`'],
    ['Strategies', STRATEGIES.length, STRATEGIES.map((s) => c(s)).join(', ')],
  ];

  const body = [
    h2('What this system is'),
    p('`sop-to-action` is a symbolic chat engine: a user turn becomes a <b>SOP Lang v1.1 circuit</b> on a blackboard, the'
      + ' circuit is rewritten by a registry of ops, a strategy plans and solves the turn, and a realizer writes the reply.'
      + ' Everything that decides <i>what</i> happens — schemas, rules, cues, discourse patterns, constraints, preferences,'
      + ' knowledge — is data in `.sop` files; the JavaScript is glue. That is why this wiki can be generated: the facts are files.'),
    ul([
      '<b>Closed schemas.</b> Every wire type and every slot key is declared in `schemas/*.sop` and validated strictly; a typo in the data fails loudly at startup, not silently at run time.',
      '<b>One op registry.</b> `src/rewriters/index.mjs` maps op names to functions; `knowledge/tools/ops.sop` declares each op as an `op.decl` wire, and startup parity fails if the two diverge.',
      '<b>Interchangeable strategies.</b> Five engines share the same ops, the same grounding path and the same reply policy; only the reasoning/planning differs.',
      '<b>Ensemble selection.</b> The `ensemble` strategy runs all five on one formalization, scores the candidates with the no-LLM metrics and returns the best one, per a policy that is data (`knowledge/rules/ensemble/`).',
      '<b>Intent layer.</b> `turn.intent` wires are produced from data (`knowledge/rules/intent/patterns.sop`) — no phrase list in code.',
      '<b>Reply policy as data.</b> `knowledge/rules/discourse/constraints.sop` decides what a reply may contain (coherence, anti-repeat, social acknowledgements, fallbacks).',
      '<b>Measured, no LLM in the loop.</b> File-based eval cases with strict auto-checks, plus a fluency LM and a VSA coherence metric.',
      '<b>Honest by construction.</b> Absence is a wire (`kind=unknown_entity`), never an invented sentence.',
    ]),
    src(['README.md', 'vision/proposal.md']),

    h2('The wiki, by section'),
    ...pageRegistry().map((group) => [
      h3(group.group),
      ul(group.items.map((item) => `${wiki(item.file, esc(item.title))} — <span class="muted">${esc(item.sub || '')}</span>`)),
    ].join('\n')),
    src(['tools/build-wiki.mjs (pageRegistry)']),

    h2('Live statistics (computed at build time)'),
    table(['Measure', 'Value', 'Where it comes from'], stats.map((r) => [esc(r[0]), r[1], r[2]])),
    src(['schemas/*.sop', 'knowledge/tools/ops.sop', 'knowledge/**', 'eval/**', 'tools/wire-inventory.mjs']),

    h2('The knowledge corpus at a glance'),
    p(`The knowledge tree holds <b>${n(total.wires)}</b> wires in <b>${n(total.files)}</b> files (<b>${n(total.lines)}</b> lines).`
      + ` The largest single file is <b>${n(knowledge.maxLines)}</b> lines — the <code>&lt;1000-line</code> sharding rule holds`
      + ` (average ${Math.round(knowledge.totalLines / Math.max(1, knowledge.fileCount))} lines/file).`),
    table(['Wire type', 'Count'], [...total.types.entries()].sort((a, b) => b[1] - a[1]).map(([type, count]) => [c(type), n(count)])),
    p(`${wiki('knowledge.html', 'Full knowledge tree')} — per-domain shards, headers, lazy loading, SKW export.`),
    src(['node tools/wire-inventory.mjs']),

    h2('How to regenerate'),
    ol([
      `Run ${c('node tools/build-wiki.mjs')} (or ${c('npm run wiki:build')} once the script exists in ${c('package.json')}). It rewrites this whole directory.`,
      'The build reads `schemas/`, `knowledge/`, `eval/`, `demo-chat/cli.mjs` and `package.json`; it imports the real parser (`src/core/sop.mjs`) and the real inventory (`tools/wire-inventory.mjs`) instead of re-implementing them.',
      'It ends with a <b>link check</b>: every internal `href` and every `#anchor` must resolve inside the generated directory, otherwise the build fails.',
      `The only timestamp is in the page footer (${c('generated at <ISO>')}); the content is deterministic.`,
    ]),
    note('The wiki reflects the working tree it was generated from. Files another worker is still editing show up in '
      + 'whatever state they are in at build time — regenerate to refresh.'),
  ].join('\n');

  return { file: 'index.html', title: 'sop-to-action wiki', subtitle: 'Every concept, schema, wire type, strategy, rule collection and tool — generated from the repository.', body };
}

// ---------------------------------------------------------------------------------------------
// Page: concepts & phases
// ---------------------------------------------------------------------------------------------
function pagePipeline(ctx) {
  const { ops, dt } = ctx;
  const byPhase = new Map(PHASE_ORDER.map((phase) => [phase, []]));
  for (const op of ops) {
    if (!byPhase.has(op.phase)) byPhase.set(op.phase, []);
    byPhase.get(op.phase).push(op);
  }
  const phaseGroups = new Map();
  for (const group of dt.groups) {
    if (!phaseGroups.has(group.phase)) phaseGroups.set(group.phase, []);
    phaseGroups.get(group.phase).push(group);
  }

  const phaseNarrative = {
    bind: [
      'The first rewrite: <code>lex.bind</code> turns the <code>core.word</code> and <code>syntax.clause</code> material of the NLU'
      + ' circuit into <code>lex.cue</code> wires and registers <code>turn.entity</code> referents; <code>memory.recall_context</code>'
      + ' pulls the session\'s remembered name/likes back into the turn. The decision table group <code>g_bind</code> runs while',
      '<code>f.bound=false</code> and stops the moment the meta wire says <code>bound=true</code>.',
    ].join(' '),
    interpret: [
      'Interpretation is where a sentence becomes a task: claims (<code>interpret.emit_claims</code>), a question'
      + ' (<code>interpret.emit_question</code>/<code>interpret.resolve_clauses</code>), the assimilation flag, and — the newest'
      + ' layer — <code>interpret.intent</code>, which matches <code>knowledge/rules/intent/patterns.sop</code> against the bound cues,'
      + ' the syntax shapes and the extracted features and emits standardised <code>turn.intent</code> wires.',
      `The group's <code>post_op</code> is ${c('interpret.intent')}, so no planning rule ever sees a turn without its intents.`,
    ].join(' '),
    plan: [
      'Planning is explicit: every capability becomes a <code>plan.step</code> (<code>plan.emit_step</code>) and'
      + ' <code>plan.finalize_initial</code> wraps the steps into a <code>plan.goal</code> with a status. The rules in'
      + ' <code>g_plan</code> are what a user would call "understanding the request": utility/arithmetic first, then the'
      + ' specialised solvers by question kind, then the fallbacks.',
    ].join(' '),
    solve: [
      'Solving is the execution of the plan: <code>plan.execute_next_step</code> pops one pending <code>plan.step</code> and'
      + ' dispatches its capability, so the same op can run in any strategy. Findings land as <code>solve.finding</code> wires'
      + ' with a <code>kind</code> (<code>direct_fact</code>, <code>missing_attribute</code>, <code>unknown_entity</code>,'
      + ' <code>class_exception</code>, <code>serendipity</code>, <code>memory_bridge</code>, …) plus provenance',
      '(<code>source_shard</code>, <code>source_wire</code>, <code>interest</code>).',
    ].join(' '),
    replan: [
      'Replanning is recursive repair: <code>meta.replan</code> records a <code>plan.rewrite</code> with a <code>reason</code>'
      + ' (<code>unknown_entity</code>, <code>missing_attribute_pivot</code>, <code>exception_discovered</code>,'
      + ' <code>enrich_dry_answer</code>, <code>memory_serendipity_bridge</code>) and queues the compensating capability, then'
      + ' <code>plan.mark_replan_done</code> closes the phase. This is where an invented entity becomes an honest abstention and a'
      + ' dry answer becomes a pivoted one — as data, not as code.',
    ].join(' '),
    compose: [
      'Composition compresses or connects what was found (<code>transform.summarize</code>, <code>transform.compose</code>) before'
      + ' the reply is realized.',
    ].join(' '),
    realize: [
      'Realization is the single reply op: <code>chat.reply</code> plans discourse moves, applies'
      + ' <code>knowledge/rules/discourse/constraints.sop</code> and renders <code>discourse.pattern</code> templates into the'
      + ' <code>reply1</code> wire (<code>chat.reply</code> type). The op is <b>pure</b>: it never writes session state — the host'
      + ' (<code>src/index.mjs</code>) owns the turn commit.',
    ].join(' '),
  };

  const phaseOps = (phase, list) => table(
    ['op', 'pure', 'reads', 'writes', 'summary'],
    list.map((op) => [
      `<span id="op-${esc(op.name)}"></span>${opLink(op.name)}`,
      op.pure === 'true' ? pill('pure', 'ok') : pill('state'),
      codeList(op.reads),
      codeList(op.writes),
      esc(op.summary),
    ]),
  );

  const body = [
    h2('One turn, end to end'),
    p('A message crosses seven boundaries. Spell correction and NLU are outside this repo (they are the `symbolic-spell` and'
      + ' `soplang-nlu` projects); everything from the circuit on lives here.'),
    ol([
      `<b>CLI</b> — ${c('demo-chat/cli.mjs')} reads a line, applies the spell bridge (<code>demo-chat/spell-bridge.mjs</code>, stage 1 sanitizer), and calls <code>session.turn(text)</code>.`,
      `<b>Parse</b> — ${c('src/nlu/reader.mjs')} runs <code>soplang-nlu</code> (<code>spacy</code> default, <code>hmm-rules</code> fallback). Multi-sentence turns go through <code>parseDiscourse</code> (<code>splitSentencesClean</code> keeps decimals and abbreviations).`,
      `<b>Circuit</b> — <code>Circuit.fromSop(sop)</code> (${c('src/core/circuit.mjs')}) materialises the blackboard with provenance (<code>viaOp</code>, <code>wave</code>).`,
      `<b>Rewrite</b> — the active strategy runs ops from the registry; the decision table also executes <code>dt.group</code>/<code>dt.rule</code> waves (max 14), which is where <code>bind → interpret → plan → solve → replan → compose</code> happens.`,
      `<b>Reply</b> — the <code>reply1</code> wire is read; non-decision-table strategies write it themselves, the decision-table strategy reaches it through the <code>chat.reply</code> op.`,
      `<b>Host commit</b> — <code>interpret.intent</code> re-runs over the finished circuit, <code>applyStatePrefIntents</code> merges stated preferences, <code>updateQudFromReply</code> advances the QUD state, and <code>commitTurnToSession</code> records the turn.`,
    ]),
    src(['src/index.mjs', 'demo-chat/cli.mjs', 'demo-chat/spell-bridge.mjs', 'src/nlu/reader.mjs', 'src/core/circuit.mjs']),

    ...PHASE_ORDER.filter((phase) => (byPhase.get(phase) || []).length || (phaseGroups.get(phase) || []).length).map((phase) => [
      h2(`Phase: ${phase}`, `phase-${phase}`),
      p(phaseNarrative[phase] || ''),
      (byPhase.get(phase) || []).length ? phaseOps(phase, byPhase.get(phase)) : '',
      (phaseGroups.get(phase) || []).length
        ? p(`Decision-table groups in this phase: ${(phaseGroups.get(phase) || []).map((g) => `${c(g.name)} (policy ${c(g.policy)}, priority ${g.priority})`).join(', ')} — see ${wiki('strategy-decision-table.html', 'the decision-table strategy')} for the full rule decode.`)
        : '',
      src(['knowledge/tools/ops.sop', 'src/rewriters/index.mjs', 'knowledge/rules/decision-table/tables.sop']),
    ].join('\n')),

    h2('Who runs which op'),
    p('The decision-table strategy reaches ops only through its rules (a rule names `op=` with `arg.*` payloads); the other'
      + ' four strategies call the same registry functions directly from `src/strategies/shared-grounding.mjs` and their own run'
      + ' methods. The full rule→op map is in the strategy pages.'),
    table(['Strategy', 'How ops are invoked', 'Ends with'],
      STRATEGIES.map((name) => {
        if (name === 'decision-table') {
          return [strategyLink(name), 'dt.rule `op=` + group `pre_op`/`post_op`', `${opLink('chat.reply')} (rule ${c('compose_discourse_circuit')})`];
        }
        return [strategyLink(name), 'direct calls in `run()` + `shared-grounding.mjs`', `a <code>reply1</code> wire of type ${typeLink('chat.reply')}`];
      })),
    src(['knowledge/rules/decision-table/tables.sop', 'src/strategies/*.mjs']),

    h2('The feature map (`f.*` keys)'),
    p('Decision-table rules and intent patterns both match on the feature vector computed by `extractFeatures`'
      + ' (`src/features/extract.mjs`). These are all of its keys, with the value domain the rules may test.'),
    table(['feature', 'domain', 'meaning'], [
      ['bound', 'true/false', 'the meta wire says the turn was bound by `lex.bind`'],
      ['assimilated', 'true/false', 'interpretation finished'],
      ['has_plan', 'true/false', 'a `plan.goal` exists'],
      ['plan_status', 'solving/ready/failed/none', 'status of the first `plan.goal`'],
      ['replan_done', 'true/false', 'the replan phase closed'],
      ['lex_intent', 'list', 'values of `lex.cue` wires of kind `intent`'],
      ['has_self_cue', 'true/false', 'a `lex.cue` of kind `self` (self-disclosure)'],
      ['clause_form', 'list', 'forms of `syntax.clause` (interrogative, imperative, declarative, fragment)'],
      ['q_kind', 'list', 'kinds of `turn.question`'],
      ['has_user_claim', 'true/false', 'a `turn.claim` exists'],
      ['entity_count', 'number', 'how many `turn.entity` wires'],
      ['entity_known', 'true/false', 'at least one entity resolved in the catalog'],
      ['has_unknown_entity', 'true/false', 'a `proper_unknown` entity (invented name)'],
      ['pending_steps', 'number', '`plan.step` wires with status `pending`'],
      ['finding_count', 'number', 'valid `solve.finding` wires (excluding remembered/missing/unknown)'],
      ['found_exception', 'true/false', 'a `class_exception` finding'],
      ['query_empty', 'true/false', 'the turn asked something no finding answers'],
      ['has_serendipity', 'true/false', 'an `explore.serendipity` step or a serendipity finding'],
      ['has_memory_likes', 'true/false', 'session memory has likes'],
      ['checked_memory_bridge', 'true/false', 'the memory bridge was already tried this turn'],
      ['intent', 'list', 'kinds of `turn.intent` — the generic intent layer'],
      ['intent_pref_&lt;key&gt;', 'value', 'payload of a `state_pref` intent (`arg.pref` → `arg.val`), dots and dashes as `_`'],
      ['has_negation', 'true/false', 'a clause carries a negation'],
      ['target_scope', 'list', 'declared referent scopes (`explicit_only`, `anaphor_focus`, `session_focus`, `meta_self`, `none`)'],
      ['entity_origin', 'list', 'referent provenance (`explicit`, `anaphor`, `qud_ref`, `spell_inferred`)'],
      ['min_entity_confidence', '0..1', 'lowest referent confidence of the turn'],
      ['has_spell_inferred', 'true/false', 'some referent came from a token rewrite'],
      ['turn_words', 'number', 'word count of the raw turn'],
      ['short_turn', 'true/false', 'at most 5 words'],
    ]),
    src(['src/features/extract.mjs']),

    h2('What the constraints do to the reply'),
    p('Whatever produced the findings, the reply passes one policy. Four moments of it, in order:'),
    ol([
      '<b>Pre-realization filter</b> — `filterFindings` drops findings that are off-target, repeated or socially wrong (`knowledge/rules/discourse/constraints.sop`).',
      '<b>Intent-driven moves</b> — acknowledgements, the epistemic confirmation and the honest declines are emitted by `emit_move` rules.',
      '<b>Move planning</b> — `planDiscourseMoves` picks `discourse.pattern` variants by move, tone and weight, rotating ids already used.',
      '<b>Clause guard</b> — `guardClauses` re-checks the realized sentences (clause hashes, token Jaccard ≥ 0.82, opener rotation) and falls back to `clarify`/`already_covered`.',
    ]),
    p(`${wiki('discourse.html', 'Discourse & style')} documents every constraint and pattern; ${wiki('pipeline.html#phase-realize', 'the realize phase')} above lists the op.`),
    src(['src/rewriters/transforms.mjs', 'knowledge/rules/discourse/constraints.sop']),
  ].join('\n');

  return {
    file: 'pipeline.html',
    title: 'Concepts & phases',
    subtitle: 'How one message travels: CLI → spell bridge → soplang-nlu → Circuit → bind → interpret → plan → solve → replan → compose → chat.reply → host commit.',
    body,
  };
}

// ---------------------------------------------------------------------------------------------
// Page: schemas & wire types (every slot, every enum)
// ---------------------------------------------------------------------------------------------
function schemaEnforcers(ctx) {
  const map = new Map();
  const add = (schemaFile, enforcer) => {
    if (!map.has(schemaFile)) map.set(schemaFile, []);
    if (!map.get(schemaFile).includes(enforcer)) map.get(schemaFile).push(enforcer);
  };
  for (const schemaFile of ctx.synthesizerSchemas) add(schemaFile, 'synthesizer `SchemaValidator` (`validateCircuit`, `compareTurn`) — `src/index.mjs`');
  add('w.s2a.pref.schema.sop', '`PreferenceStore` load + per-wire re-validation — `src/knowledge/preferences.mjs`');
  add('w.s2a.dt.schema.sop', '`DecisionTableEngine` constructor (strictUnknownTypes) — `src/strategies/decision-table.mjs`');
  add('w.s2a.kernel.schema.sop', '`BeamKernelStrategy` + `HornRegressionStrategy` constructors — `src/strategies/{beam-kernel,horn-regression}.mjs`');
  add('w.s2a.intent.schema.sop', '`loadIntentPatterns` — `src/rewriters/intent.mjs`');
  add('w.s2a.discourse.schema.sop', '`loadDiscourseConstraints` — `src/rewriters/transforms.mjs`');
  add('w.s2a.salience.schema.sop', '`SaliencePolicy.load` — `src/knowledge/catalog.mjs`');
  add('w.s2a.eval-metrics.schema.sop', '`loadFluencyPolicy` / coherence policy loader — `eval/metrics/{fluency,coherence}.mjs`');
  add('w.s2a.requests.schema.sop', 'import + export validation — `src/ingest/import-chat-knowledge.mjs`, `tools/export-to-skw.mjs`');
  add('w.s2a.culture.schema.sop', 'import + export validation — `src/ingest/import-culture.mjs`, `tools/export-to-skw.mjs`');
  add('w.s2a.practical.schema.sop', 'import validation — `src/ingest/import-chat-knowledge.mjs`');
  return map;
}

function pageSchemas(ctx) {
  const { schemas } = ctx;
  const enforcers = schemaEnforcers(ctx);
  const exampleWire = readText(OPS_FILE)
    .split('\n')
    .find((line) => line.startsWith('@op.chat.reply'));

  const layerLabels = (schemas.flatMap((s) => s.types.map((t) => t.name)));

  const body = [
    h2('The wire grammar (SOP Lang v1.1)'),
    p('A `.sop` file is a sequence of <b>wires</b>, one per line by convention:'),
    pre('@<id> <type> <key>=<value> <key>=<value> …'),
    table(['Element', 'Rule', 'Example'], [
      ['`@id`', 'mandatory wire header; `[A-Za-z_][A-Za-z0-9_-]*` dot-separated segments', c('@op.chat.reply')],
      ['`<type>`', 'mandatory, same identifier grammar; must be a declared `core.type` in a closed schema', c('op.decl')],
      ['`key=value`', 'zero or more entries; `key` follows the identifier grammar', c('phase=realize')],
      ['quoted string', 'a value that starts with `"` is a JSON string (spaces allowed, `\\"` escapes)', c('summary="The one common chat tool"')],
      ['repeated key', 'the same key repeated on one wire = a multi-valued slot (`many=true`)', c('reads=solve.finding reads=discourse.move')],
      ['`$id`', 'a reference to another wire', c('clause=$clause_1')],
      ['`?var`', 'a variable (used by matching/rule dialects)', c('?topic')],
      ['`#` comment', 'from `#` to the end of the line; `#` inside a value is preserved', c('# --- BIND ---')],
    ]),
    p('A real wire, read from `knowledge/tools/ops.sop`, and its decode:'),
    pre(exampleWire),
    table(['Part', 'Reading'], (() => {
      const tokens = String(exampleWire).split(/\s+/);
      const rows = [['`' + tokens[0] + '`', 'wire id'], ['`' + tokens[1] + '`', 'wire type (`op.decl`, declared in `w.s2a.op`)']];
      for (const token of tokens.slice(2)) {
        const eq = token.indexOf('=');
        if (eq > 0) rows.push(['`' + token.slice(0, eq) + '`', `value \`${token.slice(eq + 1)}\``]);
      }
      return rows.map((r) => [r[0], r[1]]);
    })()),
    p('`parseSop` (`src/core/sop.mjs`) preserves repeated keys as arrays of raw values, so ordering and multiplicity survive '
      + 'a round trip; `attrFirst`/`attrValues` are the accessors the engine uses everywhere.'),
    src(['src/core/sop.mjs']),

    h2('Schema files, modules and every wire type'),
    p(`There are <b>${schemas.length}</b> schema files declaring <b>${schemas.reduce((a, s) => a + s.types.length, 0)}</b> wire types and `
      + `<b>${schemas.reduce((a, s) => a + s.types.reduce((acc, t) => acc + t.slots.length, 0), 0)}</b> slot keys. A type is <b>closed</b>: a wire`
      + ' may not carry a key that the schema does not declare (with the explicit `prefix=true` escape hatch where a namespace is open).'),
    table(['Schema file', 'module', 'version', 'exports', 'types'], schemas.map((s) => [
      c(s.file),
      s.module ? c(s.module.name) : '<span class="muted">—</span>',
      s.module ? esc(s.module.version ?? '—') : '—',
      n(s.module ? s.module.exports.length : 0),
      s.types.map((t) => typeLink(t.name)).join(' '),
    ])),
    src(schemas.map((s) => s.path)),

    ...schemas.map((schema) => [
      h2(schema.file, `schema-${schema.file}`),
      schema.module
        ? p(`Module ${c(schema.module.name)} (version ${esc(schema.module.version ?? '—')}) exports ${schema.module.exports.length} types: ${schema.module.exports.map((x) => typeLink(x)).join(' ')}.`)
        : p('<span class="muted">No `core.module` wire in this file.</span>'),
      `<p class="src">source: ${c(schema.path)} — ${n(schema.wires)} wires</p>`,
      ...schema.types.map((type) => [
        h3(type.name, `type-${type.name}`),
        `<p>${tn(type.slots.length === 1
          ? 'closed={0} · 1 slot key · enforced by: {1}'
          : 'closed={0} · {1} slot keys · enforced by: {2}', [
          esc(type.closed ?? '—'),
          String(type.slots.length),
          (enforcers.get(schema.file) || ['<span class="muted">no loader validates this file directly</span>']).join('; '),
        ])}</p>`,
        type.slots.length
          ? table(
            ['key', 'types', 'enum values (all)', 'flags', 'bounds / default', 'join'],
            type.slots.map((slot) => [
              `<span id="slot-${esc(type.name)}-${esc(slot.key)}"></span>${c(slot.key)}`,
              codeList(slot.kinds),
              slot.enums.length ? slot.enums.map((v) => c(v)).join(' ') : '<span class="muted">—</span>',
              [
                slot.id ? pill('id') : '',
                slot.required === 'true' ? pill('required') : '',
                slot.present === 'true' ? pill('present') : '',
                slot.many === 'true' ? pill('many') : '',
                slot.prefix === 'true' ? pill('prefix') : '',
                slot.extra.map((key) => pill(key)).join(' '),
              ].filter(Boolean).join(' ') || '<span class="muted">—</span>',
              [
                slot.min !== undefined ? `min=${esc(slot.min)}` : '',
                slot.max !== undefined ? `max=${esc(slot.max)}` : '',
                slot.def !== undefined ? `default=${esc(slot.def)}` : '',
              ].filter(Boolean).join(' ') || '<span class="muted">—</span>',
              [slot.type ? `type=${c(slot.type)}` : '', slot.by ? `by=${c(slot.by)}` : ''].filter(Boolean).join(' ') || '<span class="muted">—</span>',
            ]),
          )
          : p('<span class="muted">No slots declared for this type.</span>'),
      ].join('\n')),
    ].join('\n')),

    h2('Type index'),
    p('Every wire type declared anywhere in `schemas/`, linking to its slot table:'),
    table(['wire type', 'schema file', 'slots'], layerLabels.sort().map((name) => {
      const owner = schemas.find((s) => s.types.some((t) => t.name === name));
      const type = owner.types.find((t) => t.name === name);
      return [typeLink(name), c(owner.file), n(type.slots.length)];
    })),
    src(['schemas/*.sop']),
  ].join('\n');

  return {
    file: 'schemas.html',
    title: 'Schemas & wire types',
    subtitle: 'Every schema file, every wire type and every slot key of the closed SOP Lang schemas, with all enum values and bounds.',
    body,
  };
}

// ---------------------------------------------------------------------------------------------
// Pages: strategies hub + one page per strategy
// ---------------------------------------------------------------------------------------------
function strategyDoc(name) {
  const absPath = join(STRATEGY_DIR, `${name}.mjs`);
  if (!existsSync(absPath)) return { path: rel(absPath), doc: null };
  const doc = classDocComment(absPath);
  return { path: rel(absPath), doc };
}

function pageStrategies(ctx) {
  const rows = STRATEGIES.map((name) => {
    const { path, doc } = strategyDoc(name);
    const first = doc ? doc.lines.find((line) => line.trim().length) : '';
    const rules = name === 'decision-table'
      ? `${ctx.dt.groups.length} groups / ${ctx.dt.rules.length} rules`
      : name === 'beam-kernel'
        ? `${ctx.beam.rules.length} beam.rule / ${ctx.beam.constraints.length} invariants / ${ctx.beam.prefs.length} pref.weight`
        : name === 'horn-regression'
          ? `${ctx.horn.rules.length} horn.rule`
          : `${ctx.placeholders[name] ? ctx.placeholders[name].wires : 0} wires (placeholder)`;
    return [
      strategyLink(name),
      c(path),
      `<span class="muted">${esc(first || '')}</span>`,
      esc(rules),
    ];
  });

  const ensembleRow = [
    strategyLink('ensemble'),
    c('src/strategies/ensemble.mjs'),
    '<span class="muted">Runs every member engine on ONE formalization and returns the best candidate: a picker, not a planner.</span>',
    esc(`${ctx.ensemble.members.entries.length} members / ${ctx.ensemble.policy.entries.length} policy wires`),
  ];

  const body = [
    h2('Five engines, one pipeline, one picker'),
    p('All five strategies share the same front end (spell bridge, `soplang-nlu`, the Circuit blackboard, `lex.bind`, '
      + '`interpret.*`) and the same reply policy; what differs is how they reason, plan and select text. Any of them can be'
      + ' switched at run time without losing session memory (`setStrategy`, the CLI `/st` command).'),
    table(['strategy', 'source', 'one-line self-description (from its class comment)', 'rule data'], [ensembleRow, ...rows]),
    p('The `ensemble` strategy is a sixth, different kind of entry: it composes no text and plans no move.'
      + ' It formalizes the turn once, runs every member of `knowledge/rules/ensemble/members.sop` on that same circuit, scores the'
      + ' candidates with the no-LLM metrics and returns the winner verbatim. It is the demo CLI default; the five engines stay'
      + ' selectable with `--strategy <name>`. See the strategy-ensemble page for its members and its policy.'),,
    src(['src/index.mjs', 'src/strategies/*.mjs', 'knowledge/rules/**']),

    h2('What is actually different'),
    table(['strategy', 'planning', 'selection', 'rule file'], [
      [strategyLink('ensemble'), `No planning of its own: it forks the one formalization per member (${ctx.ensemble.members.entries.length} members, in \`priority\` order) and scores every candidate`, 'the active `ensemble.policy` wires: strict compliance → brevity → composite naturalness (eval metrics) → member priority → seeded tie', c(ctx.ensemble.policy.path)],
      [strategyLink('decision-table'), `Recursive wildcard decision table: ${ctx.dt.groups.length} groups / ${ctx.dt.rules.length} rules over the feature vector, max 14 waves`, 'group `policy` (`first_match` / `all_matches` / `weighted_random`) + rule `priority`', c('knowledge/rules/decision-table/tables.sop')],
      [strategyLink('beam-kernel'), 'Two-stage graph activation (`fanoutCap`) then SSA beam lowering over `beam.rule` branches', 'ConstraintVerifier invariants + stratified LexicographicSelector (`session > user > policy > default`)', c('knowledge/rules/beam-kernel/refinements.sop')],
      [strategyLink('horn-regression'), 'Positive Horn closure + Goal Regression over communicative obligations `G+` with forbidden invariants', 'proof-checked derivations only (`ENTAILED` / `DIRECT` / `UNKNOWN`)', c('knowledge/rules/horn-regression/rules.sop')],
      [strategyLink('guided-synthesis'), 'QUD/utility first, then graph activation + Horn closure, then multi-branch candidate plans', 'candidate dedup by `contentHash` + constraint validation + clause dedup against delivered sentences', `${c('knowledge/rules/guided-synthesis/rules.sop')} (placeholder — logic in JS)`],
      [strategyLink('episodic-qud'), 'Episodic learning (facts/rules taught in-session) and QUD state first, then delegation to guided-synthesis', 'QUD resolution / proof-checked episodic facts', `${c('knowledge/rules/episodic-qud/rules.sop')} (placeholder — logic in JS)`],
    ]),
    src(['src/strategies/*.mjs']),

    h2('The shared grounding path'),
    p('`src/strategies/shared-grounding.mjs` is the piece that makes the comparison fair: `groundCircuit` runs `lex.bind`,'
      + ' `memory.recall_context`, `interpret.emit_claims`, the question resolution and `interpret.intent` identically for every'
      + ' strategy, so a difference between two replies is a difference in reasoning, not in parsing. The same module applies'
      + ' `knowledge/rules/discourse/constraints.sop` inside `solvePrimaryFindings`, which is why social turns, declines and'
      + ' confirmations behave the same in all of them.'),
    src(['src/strategies/shared-grounding.mjs']),
  ].join('\n');

  return {
    file: 'strategies.html',
    title: 'Strategies',
    subtitle: 'The five interchangeable engines, the ensemble that runs them all, and the rule collection each one is driven by.',
    body,
  };
}

function pageEnsemble(ctx) {
  const { members, policy } = ctx.ensemble;
  const { doc, path } = strategyDoc('ensemble');
  const paramRows = (wire) => Object.keys(wire.attrs || {})
    .filter((key) => key.startsWith('param.'))
    .sort()
    .map((key) => [c(key.slice('param.'.length)), esc(attrValues(wire, key).join(' '))]);

  const body = [
    h2('What it is'),
    doc ? ul(doc.lines.map((line) => esc(line))) : p('No class comment found.'),
    src([path]),

    h2('How a turn runs'),
    ol([
      'The host formalizes the turn ONCE (`soplang-nlu`) and hands the circuit to the strategy — no member re-parses.',
      'For every enabled `ensemble.member`, in `priority` order: fork the formalization, give the member its own session seat, and run that engine\'s `run(circuit, ctx)`.',
      'The candidate is the member\'s own `chat.reply` text — the ensemble composes nothing itself.',
      'Score every candidate with the no-LLM metrics of `eval/metrics/index.mjs` (fluency, coherence, weird, repeat) — the same numbers the eval reports.',
      'Rank the candidates by the active `ensemble.policy` wires: strict compliance, brevity compliance, composite naturalness, member `priority`, seeded tie.',
      'Return the winner\'s circuit verbatim and make its session seat the live session; the losers\' learnings are discarded.',
    ]),
    src([path, 'src/strategies/common-reply.mjs', 'eval/metrics/index.mjs']),

    h2('ensemble.member — the membership, as data'),
    p('The strategy holds no member list. Adding, disabling or re-prioritising an engine is an edit of this file, and the schema'
      + ' (`schemas/w.s2a.ensemble.schema.sop`) validates it on load. The `strategy` slot is an enum of the five engines that'
      + ' deliberately excludes `ensemble`, so a self-membership wire is a schema violation instead of a run-time loop.'),
    table(['wire id', 'member strategy', 'priority', 'enabled', 'note'],
      members.entries.map((w) => [
        c(w.id),
        strategyLink(attrFirst(w, 'strategy')),
        esc(attrFirst(w, 'priority')),
        esc(yesNo(attrFirst(w, 'enabled'))),
        `<span class="muted">${esc(attrFirst(w, 'note') || '')}</span>`,
      ])),
    src([members.path]),

    h2('ensemble.policy — the selection policy, as data'),
    p('One wire per rule family; `kind` is the closed vocabulary of the family and every threshold, weight, bonus and reason'
      + ' code lives in that wire\'s `param.*` slots. `when.cue` names the bound cue values that activate the rule. The'
      + ' precedence is fixed in the strategy in this order — compliance outranks naturalness, so a turn that constrains the'
      + ' shape of the answer cannot be outvoted by a prettier padded reply.'),
    table(['wire', 'kind', 'active when', 'reason code', 'parameters'],
      policy.entries.map((w) => [
        c(attrFirst(w, 'name')),
        c(attrFirst(w, 'kind')),
        attrValues(w, 'when.cue').length
          ? codeList(attrValues(w, 'when.cue'))
          : '<span class="muted">always</span>',
        c(attrFirst(w, 'reason') || '—'),
        paramRows(w).map(([key, value]) => `${key}=${value}`).join(' ') || '<span class="muted">—</span>',
      ])),
    src([policy.path]),

    h2('The 💭 line'),
    p('The demo CLI reports what the ensemble is: how many candidates ran, which one won, the reason code of the policy wire'
      + ' that actually separated the winner from the runner-up, and the end-to-end ensemble time.'
      + ' `/thinking` prints every candidate with its own time and composite score, with a `*` on the winner.'),
    pre('💭 ... · members 5 · pick beam-kernel (strict) · 212ms'),
    src(['demo-chat/cli.mjs']),
  ].join('\n');

  return {
    file: 'strategy-ensemble.html',
    title: 'Strategy: ensemble',
    subtitle: 'Runs the five engines on ONE formalization, scores the candidates with the no-LLM metrics, and returns the best one per a policy that lives in data.',
    body,
  };
}

function pageDecisionTable(ctx) {
  const { dt, ops } = ctx;
  const { doc, path } = strategyDoc('decision-table');
  const groupByName = new Map(dt.groups.map((g) => [g.name, g]));

  const body = [
    h2('What it is'),
    doc ? ul(doc.lines.map((line) => esc(line))) : p('No class comment found.'),
    p('The engine is `decision-table.mjs`; the rules live in ' + c(dt.path) + '. A rule is a row of a wildcard table:'
      + ' conditions on the feature vector (`f.*` present-equals, `not.*` exclusion, `min.*`/`max.*` numeric bounds) and an'
      + ' action list of registry ops, each with `arg.*` payloads.'),
    src([path, dt.path]),

    h2('How one wave runs'),
    ol([
      '`extractFeatures(circuit, session)` builds the feature vector (see the feature map on ' + wiki('pipeline.html', 'Concepts & phases') + ').',
      '`plan_status=ready` stops the loop; otherwise the highest-priority `dt.group` whose conditions match becomes the active group.',
      'The rules of that group are filtered by their own conditions and ordered by rule `priority`.',
      'The group `policy` decides how many run: `first_match` (one), `weighted_random` (one by weight, seeded RNG), `all_matches` (all).',
      'The group `pre_op`s run, then each chosen rule\'s `op`s with their `arg.*` payloads (multi-op rules align repeated `arg.*` values per op), then the `post_op`s.',
      'The wave is recorded as a `trace` entry (phase, group, rules, feature snapshot, op summaries) and the loop continues, up to `maxWaves=14`.',
    ]),
    src(['src/strategies/decision-table.mjs']),

    h2('The groups'),
    table(
      ['group', 'phase', 'policy', 'priority', 'pre_op', 'post_op', 'conditions', 'rules'],
      dt.groups
        .slice()
        .sort((a, b) => PHASE_ORDER.indexOf(a.phase) - PHASE_ORDER.indexOf(b.phase) || b.priority - a.priority)
        .map((group) => [
          `<a href="#group-${esc(group.name)}">${c(group.name)}</a>`,
          esc(group.phase),
          pill(group.policy),
          esc(group.priority),
          codeList(group.preOps),
          codeList(group.postOps),
          matcherCell(group.matcher),
          esc(dt.rules.filter((r) => r.group === group.name).length),
        ]),
    ),
    src([dt.path]),

    h2('Every rule, decoded'),
    ...dt.groups
      .slice()
      .sort((a, b) => PHASE_ORDER.indexOf(a.phase) - PHASE_ORDER.indexOf(b.phase) || b.priority - a.priority)
      .map((group) => [
        h3(`${group.phase} · ${group.name}`, `group-${group.name}`),
        p(`group policy ${c(group.policy)} · group priority ${esc(group.priority)} · ${dt.rules.filter((r) => r.group === group.name).length} rule(s)`),
        table(
          ['rule', 'priority', 'weight', 'conditions', 'actions (op + args)'],
          dt.rules
            .filter((rule) => rule.group === group.name)
            .sort((a, b) => b.priority - a.priority)
            .map((rule) => [
              `${c(rule.name)}<br><span class="muted">${esc(rule.id)}</span>`,
              esc(rule.priority),
              esc(rule.weight),
              matcherCell(rule.matcher),
              opsWithArgs(rule.ops, rule.matcher.args),
            ]),
        ),
        src([dt.path]),
      ].join('\n')),

    h2('The ops this strategy can reach'),
    p('Every `op=` named by some rule, linked to its registry entry:'),
    table(['op', 'phase', 'pure', 'writes'], [...new Set(dt.rules.flatMap((r) => r.ops).concat(dt.groups.flatMap((g) => [...g.preOps, ...g.postOps])))].sort().map((name) => {
      const op = ops.find((o) => o.name === name);
      return [opLink(name), esc(op ? op.phase : '—'), esc(op ? op.pure : '—'), codeList(op ? op.writes : [])];
    })),
    src(['knowledge/tools/ops.sop']),

    h2('The trace you see in the CLI'),
    p('`/trace` and `/thinking` in the demo chat print the wave records: the phase, the group that matched, the rules that'
      + ' fired, the ops with their summaries, and the feature snapshot that made the decision. `/table` prints the compiled'
      + ' table (`exportMarkdownTable`) — the same rows as above, generated by the engine itself.'),
    src(['demo-chat/cli.mjs', 'src/strategies/decision-table.mjs']),
  ].join('\n');

  return {
    file: 'strategy-decision-table.html',
    title: 'Strategy: decision-table',
    subtitle: 'Recursive wildcard decision tables over the blackboard features — the engine that walks bind → interpret → plan → solve → replan → compose.',
    body,
  };
}

function pageBeamKernel(ctx) {
  const { beam } = ctx;
  const { doc, path } = strategyDoc('beam-kernel');

  const decodeWire = (wire) => table(
    ['key', 'value(s)'],
    Object.entries(wire.attrs).map(([key, values]) => [c(key), values.map((raw) => esc(String(raw).replace(/^"|"$/g, ''))).join('<br>')]),
  );

  const body = [
    h2('What it is'),
    doc ? ul(doc.lines.map((line) => esc(line))) : p('No class comment found.'),
    src([path]),

    h2('How a turn runs'),
    ol([
      '`groundCircuit` (shared) binds cues, claims, question kind and intents; `activateTwoStageSubgraph` spreads activation from the turn entities with hub protection (`fanoutCap=28`).',
      '`solvePrimaryFindings` (shared) produces the `solve.finding` set and the question kind `qKind`, applying the discourse constraints.',
      'An abstract `plan.goal` (`goal_main`) is emitted with `status=solving` so the Lowering Completeness Guard has something to check.',
      'The `beam.rule`s whose `q_kind` matches `qKind` (falling back to `open_remark`) become beam branches, capped at `beamWidth=8`; each branch builds a candidate text and an SSA overlay via `Circuit.withOverlay` — duplicate `contentHash` values are dropped.',
      'The ConstraintVerifier enforces the invariants (`discourse.constraint` in the same file) plus the engine-level checks: every `plan.goal` must be `ready`, cliché openers are rejected, an unknown entity must be declared honestly.',
      'The stratified LexicographicSelector scores survivors on `[session, user, policy, default]` (the `pref.weight` layers) and the winner\'s overlay becomes the circuit.',
    ]),
    src([path, 'src/strategies/shared-grounding.mjs']),

    h2('beam.rule — every branch'),
    table(['rule id', 'name', 'q_kind', 'style', 'moves', 'max_sentences', 'layer', 'weight'],
      beam.rules.map((w) => [
        c(w.id),
        c(attrFirst(w, 'name')),
        codeList(attrValues(w, 'q_kind')),
        c(attrFirst(w, 'style')),
        codeList(attrValues(w, 'moves')),
        esc(attrFirst(w, 'max_sentences')),
        pill(attrFirst(w, 'layer')),
        esc(attrFirst(w, 'weight')),
      ])),
    src([beam.path]),

    h2('discourse.constraint — the hard invariants (kernel dialect)'),
    p('Here `discourse.constraint` is used with `rule_kind=` (the kernel\'s invariant checklist), not with the reply-policy'
      + ' keys of ' + c('knowledge/rules/discourse/constraints.sop') + ' — see ' + wiki('discourse.html', 'Discourse & style') + ' for the other dialect.'),
    table(['constraint', 'rule_kind', 'description'],
      beam.constraints.map((w) => [c(attrFirst(w, 'name')), c(attrFirst(w, 'rule_kind')), esc(attrFirst(w, 'description'))])),
    src([beam.path]),

    h2('pref.weight — stratified preferences'),
    table(['preference', 'layer', 'metric', 'weight'],
      beam.prefs.map((w) => [c(attrFirst(w, 'name')), pill(attrFirst(w, 'layer')), c(attrFirst(w, 'metric')), esc(attrFirst(w, 'weight'))])),
    p('The layers are ordered session > user > policy > default: a session-level preference can never be outvoted by a'
      + ' policy-level one, which is what keeps the assistant honest ("declare UNKNOWN") even when a more fluent candidate exists.'),
    src([beam.path]),

    h2('A whole wire, decoded'),
    p('The first `beam.rule` of the file, key by key:'),
    pre(readText(join(REPO_ROOT, beam.path)).split('\n').find((line) => line.startsWith('@b.def.deep'))),
    decodeWire(beam.rules[0]),
    src([beam.path]),
  ].join('\n');

  return {
    file: 'strategy-beam-kernel.html',
    title: 'Strategy: beam-kernel',
    subtitle: 'Two-stage graph activation, SSA beam lowering over declarative branches, constraint verification and stratified preference selection.',
    body,
  };
}

function pageHornRegression(ctx) {
  const { horn } = ctx;
  const { doc, path } = strategyDoc('horn-regression');

  const body = [
    h2('What it is'),
    doc ? ul(doc.lines.map((line) => esc(line))) : p('No class comment found.'),
    src([path]),

    h2('How a turn runs'),
    ol([
      '`groundCircuit` + `activateTwoStageSubgraph` + `solvePrimaryFindings` — the same shared grounding as every other strategy.',
      '`runHornClosure(entities, [rulesFile], verifyProofTree)` derives every positive Horn consequence over the activated entities and verifies each derivation independently.',
      'Communicative obligations `G+` are derived from the findings: `ack_claim`, `declare_unknown`, `declare_missing_slot`, `deliver_direct_answer`, `emit_verified_entailment`, `anchor_open_discussion`.',
      'Goal Regression walks the obligations in order; `forbidden` invariants (`no_ungrounded_speculation`, `no_filler_when_unknown`) propagate and block a clause.',
      'Only derivations that mention an entity of THIS turn are cited, and delivered texts are excluded — a verified fact that is irrelevant to the turn is not emitted.',
      'The reply is the joined clauses, with the epistemic tags of the clauses that survived; an empty obligation set falls back to an explicit UNKNOWN sentence.',
    ]),
    src([path, 'src/strategies/shared-grounding.mjs']),

    h2('horn.rule — every inference rule'),
    table(['rule id', 'name', 'head (conclusion)', 'body (premises)', 'priority', 'description'],
      horn.rules.map((w) => [
        c(w.id),
        c(attrFirst(w, 'name')),
        c(attrFirst(w, 'head')),
        codeList(attrValues(w, 'body')),
        esc(attrFirst(w, 'priority')),
        esc(attrFirst(w, 'description')),
      ])),
    src([horn.path]),

    h2('How the proof checker verifies a derivation'),
    p('`verifyProofTree` (`src/core/proof-checker.mjs`) is an independent verifier — it does not trust the closure that'
      + ' produced the derivation. Each conclusion node must carry premises, and every premise must be either:'),
    ul([
      '`kind=ground` — the signature `entity|attr|val` must exist in the set of ground attributes read from the catalog; a missing ground premise rejects the derivation (`missing_ground_premise`).',
      '`kind=derived` — the referenced node is verified recursively; a node already on the recursion stack is a cycle (`cycle_at:<id>`) and is rejected.',
    ]),
    p('Statuses: <b>DIRECT</b> (a single ground attribute on a known entity), <b>ENTAILED</b> (a multi-hop derivation whose'
      + ' premises all check out), <b>UNKNOWN</b> (open-world absence — never fabricated), <b>REJECTED</b> (broken or cyclic).'
      + ' Only `ENTAILED`/`DIRECT` clauses are allowed into the reply, and the tag travels into the trace metadata as'
      + ' `proofVerification.epistemicTags`.'),
    src(['src/core/proof-checker.mjs', 'src/strategies/horn-regression.mjs']),

    h2('The obligations, in code'),
    table(['obligation', 'emitted when', 'clause it produces'], [
      [c('ack_claim'), 'remembered findings exist', 'an acknowledgement naming the user / the remembered likes'],
      [c('declare_unknown'), 'an unknown entity finding exists', 'the honest UNKNOWN declaration with `(epistemic status: UNKNOWN …)`'],
      [c('declare_missing_slot'), 'a missing attribute finding exists', '`Open-world check: …`'],
      [c('deliver_direct_answer'), 'primary (valid) findings exist', 'the first two grounded finding texts'],
      [c('emit_verified_entailment'), 'Horn derivations touch this turn\'s entities', '`Verified link (<ruleId>): …`'],
      [c('anchor_open_discussion'), 'nothing above fired', 'a greeting or an anchored lead fact'],
    ]),
    src(['src/strategies/horn-regression.mjs']),
  ].join('\n');

  return {
    file: 'strategy-horn-regression.html',
    title: 'Strategy: horn-regression',
    subtitle: 'Positive Horn closure checked by an independent proof checker, plus Goal Regression over communicative obligations.',
    body,
  };
}

function pagePlaceholderStrategy(ctx, name, extra) {
  const { doc, path } = strategyDoc(name);
  const placeholder = ctx.placeholders[name];
  return {
    file: `strategy-${name}.html`,
    title: `Strategy: ${name}`,
    subtitle: extra.subtitle,
    body: [
      h2('What it is'),
      doc ? ul(doc.lines.map((line) => esc(line))) : p('No class comment found.'),
      src([path]),

      h2('How a turn runs'),
      ol(extra.steps.map((step) => esc(step))),
      src([path, 'src/strategies/shared-grounding.mjs']),

      h2('Its rule file'),
      placeholder && placeholder.exists
        ? note(`<b>${esc(placeholder.path)}</b> is a comment-only placeholder: ${placeholder.wires} wires `
          + '(`parseSop` yields an empty array). The logic is JavaScript today; the Phase B plan is to externalize it into this file,'
          + ' exactly like the other three strategies.')
        : note(`<b>${esc(placeholder ? placeholder.path : `knowledge/rules/${name}/rules.sop`)}</b> is missing from this tree.`),
      placeholder && placeholder.comments.length ? pre(placeholder.comments.join('\n')) : '',
      extra.notes,
      src([placeholder ? placeholder.path : 'knowledge/rules']),
    ].join('\n'),
  };
}

// ---------------------------------------------------------------------------------------------
// Page: tools & ops (registry + host surface)
// ---------------------------------------------------------------------------------------------
function pageTools(ctx) {
  const { ops, cli, pkg, tools, registry } = ctx;
  const registryList = Array.isArray(registry) ? registry : [];
  const declared = ops.map((op) => op.name).sort();
  const onlyRegistry = registryList.filter((name) => !declared.includes(name));
  const onlyDecl = declared.filter((name) => !registryList.includes(name));

  const phases = PHASE_ORDER.filter((phase) => ops.some((op) => op.phase === phase))
    .concat([...new Set(ops.map((op) => op.phase))].filter((phase) => !PHASE_ORDER.includes(phase)));

  const body = [
    h2('The op registry'),
    p(`The registry (${c('src/rewriters/index.mjs')}) maps ${registryList.length || '?'} op names to functions; ${c('knowledge/tools/ops.sop')} declares `
      + `each of them as an <code>op.decl</code> wire (${ops.length} declared). Startup parity (<code>assertOpDeclarations</code>) fails if the two `
      + 'diverge, and it also enforces that exactly one op declares `writes=chat.reply` — the Phase A invariant that says there is a single '
      + 'reply tool.'),
    registryList.length
      ? table(['check', 'result'], [
        ['registry ops without an `op.decl`', onlyRegistry.length ? onlyRegistry.map((x) => c(x)).join(' ') : pill('none — parity holds', 'ok')],
        ['`op.decl` names without a registry op', onlyDecl.length ? onlyDecl.map((x) => c(x)).join(' ') : pill('none — parity holds', 'ok')],
        ['ops declaring `writes=chat.reply`', ops.filter((op) => op.writes.includes('chat.reply')).map((op) => c(op.name)).join(' ') || pill('none', 'pending')],
      ])
      : note(`Could not import the live registry in this environment (${esc(registry && registry.error ? registry.error : 'unknown error')}); the declared catalog is shown below.`),
    src(['knowledge/tools/ops.sop', 'src/rewriters/index.mjs', 'src/index.mjs']),

    h2('How to read an op'),
    table(['op.decl key', 'meaning'], [
      [c('name'), 'the registry key (also the `op=` value a decision-table rule uses)'],
      [c('phase'), 'which phase of the turn it belongs to (`bind`, `interpret`, `plan`, `solve`, `replan`, `compose`, `realize`)'],
      [c('pure'), '`true` = reads the circuit plus read-only catalog/preference lookups and writes wires; `false` = touches session state, the memory/sqlite store or the NLU'],
      [c('reads'), 'wire types the op inspects (repeated key)'],
      [c('writes'), 'wire types the op emits (repeated key)'],
      [c('arg.*'), 'arguments the op accepts — the same payload a decision-table rule passes as `arg.*`'],
      [c('summary'), 'one-line contract'],
    ]),
    src(['knowledge/tools/ops.sop']),

    ...phases.map((phase) => [
      h2(`Phase: ${phase}`, `phase-ops-${phase}`),
      table(
        ['op', 'pure', 'reads', 'writes', 'args', 'summary'],
        ops.filter((op) => op.phase === phase).map((op) => [
          `<span id="op-${esc(op.name)}"></span>${c(op.name)}`,
          op.pure === 'true' ? pill('pure', 'ok') : pill('state'),
          codeList(op.reads),
          codeList(op.writes),
          op.args && Object.keys(op.args).length
            ? Object.entries(op.args).map(([key, values]) => `${c(`arg.${key}`)}=${values.map((v) => esc(v)).join('|')}`).join(' ')
            : '<span class="muted">—</span>',
          esc(op.summary),
        ]),
      ),
      src(['knowledge/tools/ops.sop']),
    ].join('\n')),

    h2('The CLI: slash commands'),
    p(`The interactive demo chat (${c(cli.path)}) answers these commands. The list below is parsed from the command dispatch, `
      + 'so it cannot drift from the code.'),
    table(['command', 'what it does'], cli.commands.map((command) => [c(command), esc(commandHelp(command))])),
    cli.shortcuts.length
      ? p('Strategy shortcuts: ' + cli.shortcuts.map((s) => `${c(s.command)} → ${c(s.strategy)}`).join(', ') + '.')
      : '',
    src([cli.path]),

    h2('The CLI: flags'),
    cli.usage ? pre(cli.usage) : '',
    table(['flag', 'meaning'], cli.flags.map((flag) => [c(flag), esc(flagHelp(flag))])),
    p('Defaults as coded: `--strategy guided-synthesis`, `--storage sqlite` (the CLI), `--spell hybrid`, `--nlu spacy`, `--seed 101`.'),
    src([cli.path]),

    h2('npm scripts'),
    table(['script', 'command'], Object.entries(pkg.scripts).map(([name, command]) => [c(name), c(command)])),
    p(`Engines: ${c(pkg.engines.node || '>=20')}. Every script runs with zero npm dependencies.`),
    src([pkg.path]),

    h2('Tool scripts'),
    table(['script', 'purpose (its own header)'], tools.map((tool) => [
      c(tool.name),
      tool.doc && tool.doc.length ? esc(tool.doc.find((line) => line.trim().length) || '') : '<span class="muted">—</span>',
    ])),
    src(tools.map((tool) => tool.path)),
  ].join('\n');

  return {
    file: 'tools.html',
    title: 'Tools & ops',
    subtitle: `The ${ops.length}-op registry by phase, plus the host surface: slash commands, flags, npm scripts and tool scripts.`,
    body,
  };
}

function commandHelp(command) {
  const map = {
    '/help': 'print the command list',
    '/quit': 'close the chat',
    '/exit': 'close the chat',
    '/st': 'list or switch the active strategy (aliases: /strategy, /strategies)',
    '/strategy': 'list or switch the active strategy',
    '/strategies': 'list or switch the active strategy',
    '/compare': 'run the same text through all five strategies side by side (alias /cmp)',
    '/storage': 'show or switch the storage backend (`memory` | `sqlite`)',
    '/nlu': 'show or switch the soplang-nlu parser (`spacy` | `hmm-rules` | …)',
    '/spell': 'show or switch the spell-check strategy (includes `off`)',
    '/facts': 'show the episodic rules/facts learned in this session',
    '/forget': 'clear the learned episodic rules/facts and WSD corrections',
    '/thinking': 'toggle the grey thinking line under each answer',
    '/trace': 'toggle the detailed trace (syntax, plan, facts)',
    '/circuit': 'print the last Blackboard circuit plus its schema check',
    '/memory': 'print the session memory (name, likes, focus, history)',
    '/table': 'print the compiled decision table from the rules file',
    '/eval': 'print the last eval run (`eval/last-run.json`)',
    '/seed': 'reseed the session RNG',
    '/reset': 'reset the session',
  };
  return map[command] || 'see the dispatch in demo-chat/cli.mjs';
}

function flagHelp(flag) {
  const map = {
    '--spell': 'spell-check strategy (`hybrid` default; `off` disables the sanitizer)',
    '-s': 'short form of `--spell`',
    '--nlu': 'soplang-nlu parser (`spacy` default, `hmm-rules` fallback)',
    '--strategy': 'strategy to start with (`guided-synthesis` default)',
    '--st': 'short form of `--strategy`',
    '--storage': 'storage backend (`sqlite` by default in the CLI)',
    '--seed': 'session seed (default 101)',
    '--trace': 'start with the trace line enabled',
    '-t': 'short form of `--trace`',
    '--once': 'answer one line and exit',
    '--help': 'print the usage line',
    '-h': 'short form of `--help`',
  };
  return map[flag] || '—';
}

// ---------------------------------------------------------------------------------------------
// Page: intent taxonomy
// ---------------------------------------------------------------------------------------------
function pageIntents(ctx) {
  const { intents, cues, dt, constraints } = ctx;
  const cueByValue = new Map(cues.groups.map((group) => [group.value, group]));
  const kinds = [...new Set(intents.patterns.map((pattern) => pattern.kind))].sort();
  const intentRules = dt.rules.filter((rule) => rule.matcher.f.intent || rule.matcher.not.intent || Object.keys(rule.matcher.f).some((key) => key.startsWith('intent_pref_')));
  const intentConstraints = constraints.constraints.filter((rule) => rule.whenIntent.length);

  const cueCell = (values) => values.map((value) => {
    const group = cueByValue.get(value);
    const phrases = group ? group.phrases : [];
    return `${c(value)}${phrases.length ? `<br><span class="muted">${phrases.slice(0, 6).map((phrase) => esc(phrase)).join(', ')}${phrases.length > 6 ? `, +${phrases.length - 6} more` : ''}</span>` : ''}`;
  }).join('<br>') || '<span class="muted">—</span>';

  const body = [
    h2('What the intent layer is'),
    p('`interpret.intent` (' + c('src/rewriters/intent.mjs') + ') evaluates '
      + c(intents.path) + ' generically: each `intent.pattern` wire is a condition set over the bound '
      + '`lex.cue` wires, the `syntax.*` shapes and the feature vector, and every pattern that matches emits its own '
      + '`turn.intent` wire. There is no per-kind JavaScript and no phrase list in code — the phrases are `core.word` cues in '
      + c(cues.path) + '.'),
    ul([
      'Multi-intent turns are the normal case: "Can penguins fly? Answer with one word." yields `ask_question` + `instruct`.',
      'Higher `priority` wins when two patterns emit the same `(kind, target)` pair, so a refinement rule can supersede a coarse one.',
      '`%`-payloads are resolved by the engine: `%text` (raw turn), `%first_entity`, `%primary_entity`, `%clause_slot`, `%q_kind`.',
      'Exactly one pattern is `fallback=true` (`smalltalk`): it is evaluated only when nothing else matched.',
      '`arg.target_scope` declares where the referents of that intent may come from; the strategies read it through `turnTargets`.',
    ]),
    src([intents.path, 'src/rewriters/intent.mjs']),

    h2('The taxonomy'),
    table(['kind', 'patterns', 'payload convention'], kinds.map((kind) => {
      const ofKind = intents.patterns.filter((pattern) => pattern.kind === kind);
      const args = [...new Set(ofKind.flatMap((pattern) => Object.keys(pattern.args).map((key) => `arg.${key}`)))];
      return [c(kind), n(ofKind.length), args.length ? args.map((key) => c(key)).join(' ') : '<span class="muted">—</span>'];
    })),
    src([intents.path]),

    h2('Every pattern, decoded'),
    table(
      ['pattern', 'kind', 'when.cue (trigger phrases)', 'when.syntax', 'when.feature', 'exclusions', 'payload', 'target', 'priority'],
      intents.patterns.map((pattern) => [
        `${c(pattern.name)}<br><span class="muted">${esc(pattern.id)}</span>${pattern.fallback ? ' ' + pill('fallback', 'pending') : ''}`,
        c(pattern.kind),
        cueCell(pattern.whenCue),
        codeList(pattern.whenSyntax),
        codeList(pattern.whenFeature),
        [
          pattern.notCue.length ? `not.cue: ${pattern.notCue.map((v) => esc(v)).join(', ')}` : '',
          pattern.notSyntax.length ? `not.syntax: ${pattern.notSyntax.map((v) => esc(v)).join(', ')}` : '',
          pattern.notFeature.length ? `not.feature: ${pattern.notFeature.map((v) => esc(v)).join(', ')}` : '',
        ].filter(Boolean).join('<br>') || '<span class="muted">—</span>',
        Object.keys(pattern.args).length
          ? Object.entries(pattern.args).map(([key, values]) => `${c(`arg.${key}`)}=${values.map((v) => esc(v)).join('|')}`).join('<br>')
          : '<span class="muted">—</span>',
        pattern.target ? c(pattern.target) : '<span class="muted">—</span>',
        esc(pattern.priority),
      ]),
    ),
    src([intents.path]),

    h2('The cue phrases that trigger them'),
    p(`All ${cues.groups.reduce((a, g) => a + g.phrases.length, 0)} cue phrases of ${c(cues.path)}, grouped by the feature their ` + '`means=` names. '
      + 'The engine compares a condition `when.cue=<value>` with the `value` of a bound `lex.cue` wire and with its matched phrase '
      + '`token`, so a phrase here is literally what a user has to type.'),
    table(['cue value (`means=s2a.*.<value>`)', `${'phrases'}`, 'source'], cues.groups.map((group) => [
      `${c(group.value)}<br><span class="muted">${esc(group.means)}</span>`,
      group.phrases.map((phrase) => esc(phrase)).join(', '),
      esc([...group.sources].join(', ') || '—'),
    ])),
    cues.aliases.length
      ? p(`The file also carries ${cues.aliases.length} alias \`core.word\` wires (surface form → canonical entity name) that feed the catalog, not the intent layer.`)
      : '',
    src([cues.path]),

    h2('How intents reach the strategies'),
    ul([
      `Every strategy sees them through <code>extractFeatures</code>: <code>f.intent=&lt;kind&gt;</code> and <code>f.intent_pref_&lt;key&gt;=&lt;value&gt;</code> (see the ${wiki('pipeline.html', 'feature map')}).`,
      `The decision table already routes on them (${intentRules.length} rules use <code>f.intent</code>/<code>f.intent_pref_*</code>); ${wiki('strategy-decision-table.html', 'the rule decode')} lists them.`,
      `The discourse policy reacts to them: ${intentConstraints.length} constraints key on <code>when_intent</code> (see ${wiki('discourse.html', 'Discourse & style')}).`,
      'The host merges `state_pref` payloads into `session.prefs` after the turn (`applyStatePrefIntents`), so a preference stated once steers every later turn.',
    ]),
    table(['decision-table rule', 'group', 'intent conditions', 'actions'],
      intentRules.map((rule) => [
        c(rule.name),
        c(rule.group),
        matcherCell({ f: Object.fromEntries(Object.entries(rule.matcher.f).filter(([key]) => key === 'intent' || key.startsWith('intent_pref_'))), not: Object.fromEntries(Object.entries(rule.matcher.not).filter(([key]) => key === 'intent')), min: {}, max: {} }),
        opsWithArgs(rule.ops, rule.matcher.args),
      ])),
    src(['src/features/extract.mjs', 'knowledge/rules/decision-table/tables.sop', 'knowledge/rules/discourse/constraints.sop']),
  ].join('\n');

  return {
    file: 'intents.html',
    title: 'Intent taxonomy',
    subtitle: `Every intent.pattern (${intents.patterns.length}) and every cue phrase (${cues.groups.reduce((a, g) => a + g.phrases.length, 0)}) that triggers it.`,
    body,
  };
}

// ---------------------------------------------------------------------------------------------
// Page: discourse & style
// ---------------------------------------------------------------------------------------------
function pageDiscourse(ctx) {
  const { discourse, constraints, beam } = ctx;
  const moves = [...new Set(discourse.patterns.map((pattern) => pattern.move))].sort();

  const body = [
    h2('Two data files decide the shape of a reply'),
    ul([
      `${c(discourse.path)} — the surface templates: one <code>discourse.pattern</code> wire per (move, tone, condition) variant, with a weight so a variant can be preferred.`,
      `${c(constraints.path)} — the policy: one <code>discourse.constraint</code> wire per rule about what a reply may contain, in five families (coherence, social/meta, anti-repeat, move emission, fallback).`,
    ]),
    p('The engine that applies them is generic (' + c('src/rewriters/transforms.mjs') + '): a pre-realization finding filter, '
      + 'intent-driven move emission, move planning over the patterns, and a post-realization clause guard. Because every strategy '
      + 'shares this path, a clause here applies to all five.'),
    src([discourse.path, constraints.path, 'src/rewriters/transforms.mjs']),

    h2('discourse.pattern — every variant'),
    ...moves.map((move) => [
      h3(`move: ${move}`, `move-${move}`),
      table(['id', 'tone', 'when', 'weight', 'text template'],
        discourse.patterns.filter((pattern) => pattern.move === move).map((pattern) => [
          c(pattern.id),
          esc(pattern.tone || '—'),
          esc(pattern.when || '—'),
          esc(pattern.weight),
          `<span class="mono">${esc(pattern.text)}</span>`,
        ])),
    ].join('\n')),
    p('Templates fill slots handed to them by the reply op (`{fact}`, `{user_name}`, `{user_prefix}`, `{likes_list}`, '
      + '`{topic}`, `{answer}`, `{clause}`, `{raw_token}`, `{memory_topic}`, `{user_comma}`). A move with no matching pattern falls '
      + 'back to the finding text itself — no content is ever dropped because of a missing template.'),
    src([discourse.path]),

    h2('discourse.constraint — the reply policy, in full'),
    table(
      ['constraint', 'action', 'scope', 'match_by', 'window', 'threshold', 'on_hit', 'unless', 'allow_kind / when_intent', 'priority'],
      constraints.constraints.map((rule) => [
        `${c(rule.name)}<br><span class="muted">${esc(rule.id)}</span>`,
        pill(rule.action || '—'),
        esc(rule.scope || '—'),
        esc(rule.matchBy || '—'),
        esc(rule.window.join(',') || '—'),
        esc(rule.threshold.join(',') || '—'),
        esc(rule.onHit || '—'),
        rule.unless.length ? rule.unless.map((v) => esc(v)).join(', ') : '<span class="muted">—</span>',
        [
          rule.allowKind.length ? `${ui('allowLabel')} ${rule.allowKind.map((v) => esc(v)).join(', ')}` : '',
          rule.whenIntent.length ? `${ui('whenLabel')} ${rule.whenIntent.map((v) => esc(v)).join(', ')}` : '',
          rule.unlessIntent.length ? `${ui('unlessLabel')} ${rule.unlessIntent.map((v) => esc(v)).join(', ')}` : '',
          rule.whenIntentArg.length ? `${ui('argLabel')} ${rule.whenIntentArg.map((v) => esc(v)).join(', ')}` : '',
          rule.emitMove ? `${ui('emitLabel')} <code>${esc(rule.emitMove)}</code> (${esc(rule.emitKind || '—')})` : '',
          rule.whenEmpty ? ui('onlyWhenNothing') : '',
        ].filter(Boolean).join('<br>') || '<span class="muted">—</span>',
        esc(rule.priority),
      ]),
    ),
    src([constraints.path]),

    h2('Family by family'),
    table(['family', 'constraints', 'what it protects'], [
      ['coherence', constraints.constraints.filter((r) => /coherence|referent/.test(r.name)).map((r) => c(r.name)).join(' '), 'the answer must be about THIS turn\'s referents; a turn that resolved nothing may not be answered with a retrieved fact'],
      ['social & meta', constraints.constraints.filter((r) => /social|praise|thanks|critique|epistemic|decline|command/.test(r.name)).map((r) => c(r.name)).join(' '), 'a compliment, a thank-you, a complaint, an epistemic follow-up, an unsupported instruction or a session command is answered by a move, never by a dataset finding'],
      ['anti-repeat', constraints.constraints.filter((r) => /repeat|opener/.test(r.name)).map((r) => c(r.name)).join(' '), 'no re-emission of a delivered passage, fact, clause or near-duplicate clause; openers and patterns rotate'],
      ['fallback', constraints.constraints.filter((r) => r.action === 'fallback').map((r) => c(r.name)).join(' '), 'when everything was filtered out: ask a short clarifying question, or say the topic is already covered'],
    ]),
    p('The two exemptions that keep the guards honest: `unless=final_answer` (the user asked for a bare token — the answer must '
      + 'be emitted even if it restates an earlier passage) and `unless=reask_reformat` (the same question came back in another '
      + 'format — answering again is correct, not repetition). `unless=utility_exact` exempts exact utility output from the '
      + 'target-coherence rule, and `unless=no_targets` stands a referent-based rule down on a turn that declared no referent.'),
    src([constraints.path]),

    h2('The style knobs these honour'),
    table(['preference key', 'value in the repo', 'effect'], [
      [c('max_sentences'), '4 (global), 2 or 6 when stated by the user', 'sentence budget of the reply (`resolveReplyStyle`)'],
      [c('tone'), c('curious_and_warm'), 'selects the `tone=` variant of a pattern'],
      [c('prefer_contrasts'), 'true', 'prefer a contrast clause when two entities are on the circuit'],
      [c('prefer_memory_bridges'), 'true', 'allow the memory bridge move'],
      [c('avoid_dry_lists'), 'true', 'weave findings into prose instead of enumerating them'],
      [c('min_rich_findings'), '2', 'how many findings an answer should try to weave'],
      [c('pref.followups'), 'true (false when the user says "no more questions")', 'whether a follow-up question may close the reply'],
      [c('pref.repeat'), c('never'), 'anti-repeat policy: `never` / `vary` / `allow`'],
      [c('pref.digressions'), c('on_topic'), '`on_topic` keeps answers inside this turn\'s intent targets; `open` allows adjacent leads'],
      [c('pref.clarifications'), c('eager'), 'a low-confidence turn asks a short clarifying question (`eager`) or abstains (`minimal`)'],
      [c('pref.acknowledgments'), c('warm'), 'social turns get a warm varied acknowledgement (`warm`), a short neutral line (`concise`) or nothing (`minimal`)'],
    ]),
    p(`${wiki('preferences.html', 'Preferences')} documents where each layer lives and how the values merge.`),
    src(['knowledge/preferences/style.sop', 'src/rewriters/transforms.mjs']),

    h2('The kernel invariants (other dialect)'),
    p(`${c('knowledge/rules/beam-kernel/refinements.sop')} also declares ${beam.constraints.length} ` + '`discourse.constraint` wires, '
      + 'but with `rule_kind=` — those are the ConstraintVerifier\'s hard invariants used by beam-kernel and guided-synthesis '
      + '(`require_lowering`, `forbid_ungrounded`, `forbid_repeat`, `forbid_cliche`, `concise_direct`), not reply-policy rules.'),
    src([beam.path]),
  ].join('\n');

  return {
    file: 'discourse.html',
    title: 'Discourse & style',
    subtitle: `Every discourse.pattern (${discourse.patterns.length}) and every discourse.constraint (${constraints.constraints.length}) that shape a reply.`,
    body,
  };
}

// ---------------------------------------------------------------------------------------------
// Page: preferences
// ---------------------------------------------------------------------------------------------
function pagePreferences(ctx) {
  const { prefs, intents, schemas } = ctx;
  const prefSchema = schemas.find((schema) => schema.file === 'w.s2a.pref.schema.sop');
  const prefType = prefSchema ? prefSchema.types.find((type) => type.name === 'agent.pref') : null;
  const scopedPrefPatterns = intents.patterns.filter((pattern) => pattern.args.pref && pattern.args.scope);

  const layerRows = [
    ['request', 'the current turn circuit', 'a preference intent with `arg.scope=turn` supplies a value for this reply only'],
    ['task', '`knowledge/rules/plan/refinement.sop`', '`constraint.policy` wires apply to specific intents and declare their priority relative to the session'],
    ['session', '`session.prefs` (in memory)', '`applyStatePrefIntents` commits standing `state_pref` updates after the turn'],
    ['global', '`knowledge/preferences/*.sop` (`agent.pref` wires)', 'loaded and strictly validated by `PreferenceStore` at synthesizer construction; exposed as `catalog.prefs`'],
    ['defaults', 'the code (`resolveReplyStyle`, per-op fallbacks)', 'used when no layer defines the key'],
  ];

  const body = [
    h2('Preference and constraint layers'),
    p('`plan.resolve_constraints` resolves each key before the strategy runs. `EffectivePrefs` exposes the resolved values to ops through `ctx.prefs` and falls back to the session and global stores.'),
    table(['layer', 'where it lives', 'how it is written'], layerRows),
    src(['src/knowledge/preferences.mjs', 'knowledge/preferences/style.sop', 'src/index.mjs']),

    h2('Resolution order'),
    ol([
      'An explicit current-turn preference wins for its key.',
      'A matching task policy marked `beats_session=true` wins over a standing preference. Proofreading, for example, has task constraints for verbatim output and no follow-up questions.',
      'A standing session preference wins over a matching task policy marked `beats_session=false`.',
      'A matching task policy marked `beats_session=false` wins over global preferences.',
      'The global `agent.pref` store supplies project-wide values.',
      'The code default of the consumer (`resolveReplyStyle` defaults: `max_sentences=4`, `prefer_contrasts=true`, `prefer_memory_bridges=true`, `pref.followups=true`).',
    ]),
    p('The turn circuit records the winning value and mode in `constraint.resolved`, with `source_layer` and, when applicable, the displaced layer in `overrode` and the origin in `via_policy` or `via_intent`.'),
    src(['src/rewriters/planner.mjs', 'knowledge/rules/plan/refinement.sop', 'src/knowledge/preferences.mjs']),

    h2('The global `agent.pref` wires'),
    ...prefs.map((file) => [
      h3(file.path),
      table(['wire id', 'key', 'value'], file.wires.flatMap((wire) => wire.keys.map((entry, index) => [
        index === 0 ? c(wire.id) : '<span class="muted">↳</span>',
        c(entry.key),
        entry.values.map((value) => c(value)).join(' '),
      ]))),
    ].join('\n')),
    p('The global style files document each setting next to its wire.'),
    src(prefs.map((file) => file.path)),

    h2('The schema that keeps them honest'),
    p('`agent.pref` is a closed type with named slots for the known keys and a `pref.` prefix slot for future ones, so a new '
      + 'preference key validates without a schema edit (`prefix=true many=true`).'),
    prefType
      ? table(['slot key', 'types', 'flags'], prefType.slots.map((slot) => [
        `${c(slot.key)}`,
        codeList(slot.kinds),
        [
          slot.prefix === 'true' ? pill('prefix') : '',
          slot.many === 'true' ? pill('many') : '',
          slot.min !== undefined ? `min=${esc(slot.min)}` : '',
        ].filter(Boolean).join(' ') || '<span class="muted">—</span>',
      ]))
      : p('<span class="muted">`w.s2a.pref.schema.sop` not found.</span>'),
    p(`Full slot documentation: ${wiki('schemas.html#type-agent.pref', 'agent.pref in the schema page')}.`),
    src(['schemas/w.s2a.pref.schema.sop']),

    h2('How a preference gets stated'),
    p('The scoped preference keys are `max_sentences`, `pref.followups` and `pref.answer_format`.'),
    p('A new standing value replaces the previous value for the same key. A one-turn exception expires after the reply and the standing value resumes. Other keys keep their own values.'),
    p('“From now on, answer in one word” sets a standing format. “For this question, answer normally” lifts it for one reply. “From now on, answer normally” restores normal answers for the session.'),
    table(['pattern', 'cue value', 'payload'], scopedPrefPatterns.map((pattern) => [
      c(pattern.name),
      pattern.whenCue.map((value) => esc(value)).join(', ') || '<span class="muted">—</span>',
      Object.entries(pattern.args).map(([key, values]) => `${c(`arg.${key}`)}=${values.map((v) => esc(v)).join('|')}`).join(' ') || '<span class="muted">—</span>',
    ])),
    p('The resolver uses standing updates on the current turn too. The host commits only the session updates, so the next turn starts without the temporary overrides.'),
    src(['knowledge/rules/intent/patterns.sop', 'src/knowledge/preferences.mjs']),
  ].join('\n');

  return {
    file: 'preferences.html',
    title: 'Preferences',
    subtitle: 'Where every style knob lives, what it means, and in which order the layers win.',
    body,
  };
}

// ---------------------------------------------------------------------------------------------
// Page: knowledge tree
// ---------------------------------------------------------------------------------------------
function pageKnowledge(ctx) {
  const { knowledge, docs } = ctx;
  const total = knowledge.inventory.total;
  const rows = knowledge.inventory.rows.map(([dir, row]) => [
    c(dir),
    n(row.files),
    n(row.lines),
    n(row.wires),
    row.types.size ? formatTypes(row.types) : '<span class="muted">—</span>',
  ]);
  rows.push([`<b>TOTAL</b>`, `<b>${n(total.files)}</b>`, `<b>${n(total.lines)}</b>`, `<b>${n(total.wires)}</b>`, formatTypes(total.types)]);
  const topLevel = knowledge.inventory.rows.filter(([dir]) => dir.split('/').length <= 2);

  const body = [
    h2('How the tree is organised'),
    p('`knowledge/` has three roles, and the loader treats them differently:'),
    ul([
      `${c('knowledge/preferences/')} — <code>agent.pref</code> style wires (see ${wiki('preferences.html', 'Preferences')}).`,
      `${c('knowledge/rules/')} — one folder per strategy (${wiki('strategies.html', 'their pages')} decode them), plus the shared <code>intent/</code>, <code>discourse/</code>, <code>retrieval/</code> and <code>eval/</code> rule files.`,
      `${c('knowledge/knowledge/')} — the knowledge domains: <code>culture/</code>, <code>practical/…</code>, <code>requests/…</code>. Any new folder dropped here is discovered automatically (<code>discoverDomains()</code>).`,
    ]),
    src(['knowledge/', 'src/storage/sop-discovery.mjs']),

    h2('Wire inventory'),
    p(`Counted by ${c('tools/wire-inventory.mjs')} (the same function this page calls): one row per subtree/domain/source/category.`),
    table(['subtree / domain / source / category', 'files', 'lines', 'wires', 'wire types'], rows),
    src(['tools/wire-inventory.mjs', 'knowledge/**']),

    h2('The domains'),
    table(['domain path', 'files', 'wires', 'wire types'], topLevel.map(([dir, row]) => [
      c(dir),
      n(row.files),
      n(row.wires),
      row.types.size ? formatTypes(row.types) : '<span class="muted">—</span>',
    ])),
    p('`culture/` holds imported general-culture items plus their alias vocabulary (`core.word` wires). `practical/` holds hand-curated '
      + 'cards and the two imported datasets: `practical/dolly/<category>/NNNN.sop` (Databricks Dolly-15k) and '
      + '`practical/truthful/<category>/0001.sop` (TruthfulQA). `requests/` holds the `k.request.example` shards sampled from '
      + '`allenai/natural-instructions` by `tools/fetch-request-datasets.mjs`.'),
    src(['knowledge/knowledge/**']),

    h2('Sharding and headers'),
    p(`Every shard is a plain <code>.sop</code> file with a comment header and one wire per line. The largest file in the tree is `
      + `<b>${n(knowledge.maxLines)}</b> lines over <b>${n(knowledge.fileCount)}</b> files (average ${Math.round(knowledge.totalLines / Math.max(1, knowledge.fileCount))} lines), `
      + 'so the <b>&lt;1000 lines per shard</b> rule holds. The header block of every generated shard names its provenance:'),
    table(['header line', 'example (first shard that has it)'], ['sources', 'license', 'script', 'named']
      .map((label) => {
        const pick = knowledge.shards.find((shard) => (label === 'named' ? shard.named : shard[label]));
        const value = pick ? (label === 'named' ? pick.named : pick[label]) : null;
        return [c(label), value ? esc(value) : '<span class="muted">not present in any shard yet</span>'];
      })),
    p('<b>Provenance:</b> Dolly and TruthfulQA rows are selected and formatted by the import script without using a model. '
      + 'Each shard records its source license. Dolly is CC-BY-SA-3.0, TruthfulQA is Apache-2.0, and the Wikipedia summaries are CC-BY-SA-4.0.'),
    src(knowledge.shards.slice(0, 3).map((shard) => shard.path).concat(['src/ingest/skw-header.mjs'])),

    h2('Every shard file'),
    table(['file', 'lines', 'wires', 'sources'], knowledge.shards.map((shard) => [
      c(shard.path.replace('knowledge/knowledge/', '')),
      n(shard.lines),
      n(shard.wires),
      esc(shard.sources || '—'),
    ])),
    src(['knowledge/knowledge/**']),

    h2('The engine data files (glue, not managed knowledge shards)'),
    table(['file', 'lines', 'wires', 'wire types'], ctx.worlds.map((world) => [
      c(world.path),
      n(world.lines),
      n(world.wires),
      world.types.length ? world.types.map(([type, count]) => `${c(type)}:${count}`).join(', ') : '<span class="muted">—</span>',
    ])),
    p('These files are loaded directly by `src/index.mjs` at synthesizer construction: the lexical cues '
      + '(' + wiki('intents.html', 'the intent page') + '), the discourse patterns (' + wiki('discourse.html', 'Discourse & style') + '), the '
      + 'topic/preference bridges, the WSD senses (contextual word-sense disambiguation: a word plus its context cues picks the right '
      + 'sense) and the op catalog (`ops.sop`, documented in ' + wiki('tools.html', 'Tools & ops') + ').'),
    src(ctx.worlds.map((world) => world.path)),

    h2('Retrieval salience policy'),
    p('`knowledge/rules/retrieval/salience.sop` is the retrieval policy as data: one `salience.rule` wire per clause, applied '
      + 'generically by `SaliencePolicy` in `src/knowledge/catalog.mjs`. Four families: <b>prefer</b> (a source/attribute family '
      + 'outranks another for these question kinds), <b>gate</b> (eligibility precondition, including "do not retrieve at all on a '
      + 'social turn"), <b>filter</b> (data-quality filter over the candidate answer text) and <b>floor</b> (the score a candidate '
      + 'needs to be usable as a primary answer).'),
    table(['rule', 'kind', 'q_kind', 'intent conditions', 'sources / limits', 'priority'], ctx.salience.rules.map((wire) => {
      const read = (key) => attrValues(wire, key);
      const limits = [
        ...read('source').map((value) => `source=${value}`),
        ...read('before').map((value) => `before=${value}`),
        ...read('answer_cue').map((value) => `deny="${value}"`),
        ...['min_matched_content_tokens', 'min_score', 'allow_myth', 'allow_single', 'allow_retrieval', 'on_violation']
          .map((key) => (attrFirst(wire, key) !== undefined ? `${key}=${attrFirst(wire, key)}` : '')),
      ].filter(Boolean);
      const intents = [
        ...read('when_intent').map((value) => `when_intent=${value}`),
        ...read('unless_intent').map((value) => `unless_intent=${value}`),
      ];
      return [
        c(attrFirst(wire, 'name')),
        pill(attrFirst(wire, 'kind')),
        read('q_kind').map((value) => c(value)).join(' ') || '<span class="muted">any</span>',
        intents.length ? intents.map((value) => esc(value)).join('<br>') : '<span class="muted">—</span>',
        limits.length ? limits.map((value) => esc(value)).join('<br>') : '<span class="muted">—</span>',
        esc(attrFirst(wire, 'priority')),
      ];
    })),
    src([ctx.salience.path, 'src/knowledge/catalog.mjs']),

    h2('Lazy loading: how a shard is reached'),
    ol([
      'The catalog reads a vocabulary/token index at boot (`_bootstrapFromStore`) and, for `storage=sqlite`, re-syncs the `.sop` files that changed (`sop_files` table with mtime/size/wire count).',
      '`ensureWordLoaded(word)` loads only the shards that mention a token — the index maps token → shard ids, so a turn touches a handful of shards instead of the whole tree.',
      '`searchTextFts(queryText)` is the FTS fallback for paraphrase that the token index misses.',
      '`loadShard(shardId)` is the only path that parses a whole file, and it is called on that index\'s advice.',
      'There is no `.json` vocabulary file in the tree: the words are wires (`core.word`), and the builder (`tools/build-vsa-index.py`) reads the same `.sop` shards.',
    ]),
    src(['src/knowledge/catalog.mjs', 'src/storage/sqlite-store.mjs']),

    h2('The sqlite cache and the `pack:kb` plan'),
    p('The runtime sqlite store (`src/storage/sqlite-store.mjs`, chosen with `--storage sqlite`, the CLI default) keeps '
      + '`meta`, `sop_files`, `wires` and `wire_tokens` tables as a disposable cache: the `.sop` files stay the primary, auditable '
      + 'form and the cache is rebuilt from them. `pack:kb` (planned — `tools/pack-sqlite.mjs`) will compile the whole tree into '
      + 'one pre-indexed file for instant demo boot, with a freshness check against the primary files\' mtimes and a documented '
      + 'fallback to the lazy path when the pack is stale.'),
    src(['src/storage/sqlite-store.mjs', '.tasks/deepseek-pack-kb.md', 'package.json']),

    h2('The sop-knowledge-worlds (SKW) relationship'),
    p(`A local domain can be exported as an SKW-style world with ${c('tools/export-to-skw.mjs')}:`),
    pre('node tools/export-to-skw.mjs <domain> [--out build/skw] [--root .]\n\n'
      + 'in:  knowledge/knowledge/<domain>/*.sop + schemas/w.s2a.<domain>.schema.sop\n'
      + 'out: <out>/k.<domain>/{WORLD.md, schema.sop, shards/*.sop, catalog.json, vocab.json}'),
    p('Three generic transformations, no domain knowledge: the wire id becomes `<type>.<slug>` (`core.word` wires are collected '
      + 'into the world\'s own `shards/words.sop`), the schema is re-emitted in SKW module grammar (types become `shared=true` and '
      + '`extends=k.named.labelled`), and `vocab.json` is derived from the slot shapes (identity slots, `core.word` texts, '
      + '`many=true` atom/string slots, and any string value that ends with `?`). Everything is validated against the exported '
      + 'schema before it is written. The reverse direction is the catalog\'s `discoverSkwWorlds`, which lets the runtime read a '
      + 'published SKW world as a knowledge source.'),
    existsSync(join(REPO_ROOT, 'build', 'skw'))
      ? p(`This tree already contains an exported world at ${c('build/skw/')} (a build artifact, git-ignored): it shows the shape `
        + 'described above.')
      : '',
    src(['tools/export-to-skw.mjs', 'src/storage/sop-discovery.mjs', 'src/ingest/skw-header.mjs']),
  ].join('\n');

  return {
    file: 'knowledge.html',
    title: 'Knowledge tree',
    subtitle: `The ${n(knowledge.fileCount)} `.concat('`.sop` shards, their counts, their headers, lazy loading and the SKW export.'),
    body,
  };
}

// ---------------------------------------------------------------------------------------------
// Page: evaluation
// ---------------------------------------------------------------------------------------------
function pageEval(ctx) {
  const { cases, evalRun, intentEval, metrics, docs, cli } = ctx;
  const run = evalRun.json;
  const runRows = [];
  if (run && run.results) {
    for (const [nluName, byCase] of Object.entries(run.results)) {
      for (const [caseId, byStrategy] of Object.entries(byCase)) {
        for (const [strategy, result] of Object.entries(byStrategy)) {
          runRows.push([
            esc(nluName),
            c(caseId),
            strategyLink(strategy),
            `${esc(result.auto ? result.auto.passed : 0)}/${esc(result.auto ? result.auto.total : 0)}`,
            result.naturalness === null || result.naturalness === undefined ? '<span class="muted">—</span>' : esc(result.naturalness),
            result.correctness === null || result.correctness === undefined ? '<span class="muted">—</span>' : esc(result.correctness),
          ]);
        }
      }
    }
  }
  const smokeChat = cases.curated.find((item) => item.chat);
  const smokeExpected = cases.curated.find((item) => item.expected);

  const body = [
    h2('The chat eval: file cases, replayed turn by turn'),
    p('Each case is a folder with a scripted conversation (`chat.md`) and the checks it must satisfy (`expected.md`). The runner '
      + 'replays the user turns one by one through a single live session per strategy, so context keeping, preference adherence '
      + 'and grounding are all measurable from the file system alone.'),
    table(['case', 'where', 'turns', 'auto checks'], [
      ...cases.curated.map((item) => [c(item.id), c(item.dir), esc(item.turns), esc(item.checks)]),
      ...cases.draft.map((item) => [c(item.id), `${c(item.dir)} ${pill('draft', 'pending')}`, esc(item.turns), esc(item.checks)]),
    ]),
    src(['eval/cases/', 'eval/cases-draft/', 'eval/README.md']),

    smokeChat && smokeChat.chat ? h3(`A real case: ${smokeChat.chat}`) : '',
    smokeChat && smokeChat.chat ? pre(readText(join(REPO_ROOT, smokeChat.chat))) : '',
    smokeExpected && smokeExpected.expected ? h3(`Its checks: ${smokeExpected.expected}`) : '',
    smokeExpected && smokeExpected.expected ? pre(readText(join(REPO_ROOT, smokeExpected.expected))) : '',
    src([smokeChat && smokeChat.chat, smokeExpected && smokeExpected.expected]),

    h2('Auto-check semantics (no LLM)'),
    p('A legacy `expects:` check passes when <b>both</b> conditions hold:'),
    ol([
      '<b>Brevity</b> — the reply has at most 2 sentences (`splitSentencesClean`).',
      '<b>Content</b> — the expected answer (or an `accept:` alternative) appears as a standalone word or phrase in the <b>first</b> sentence. Words compare without case, and signed decimals stay whole.',
    ]),
    p('A legacy check shows `[FAIL: near-miss]` when the expected answer appears in the first sentence and the reply exceeds two sentences. '
      + 'The runner writes checked replies and verdicts to `response.md` and saves full transcripts in `last-run.json`. '
      + 'Run `npm run eval:rescore` to apply the current checks to saved replies.'),
    src(['eval/README.md', 'eval/run-eval.mjs']),

    h2('The last run'),
    run
      ? p(`<code>${esc(run.runAt)}</code> · seed ${esc(run.seed)} · nlu ${esc((run.nlu || []).join(', '))} · strategies ${esc((run.strategies || []).join(', '))} · cases ${esc((run.cases || []).join(', '))}`)
      : p('<span class="muted">No `eval/last-run.json` in this tree yet.</span>'),
    runRows.length ? table(['nlu', 'case', 'strategy', 'auto', 'naturalness', 'correctness'], runRows) : '',
    run ? p(`Machine-readable: ${c(evalRun.jsonPath)}; human-readable: ${c(evalRun.mdPath)}.`) : '',
    src([evalRun.jsonPath]),

    h2('The judge flow'),
    ol([
      'Run `npm run eval:chat -- --judge-tasks` to write optional judge tasks with transcripts under `eval/judge/tasks/`.',
      'An external LLM judge reads those tasks and writes `eval/judge/scores.json` (naturalness and correctness, 1-10).',
      '`npm run eval:judge:apply` merges the scores into `eval/last-run.json`/`last-run.md` next to the auto tallies (`nat`/`corr` columns; `—` means not judged).',
      '`/eval` in the demo chat prints the last run from `eval/last-run.json` without re-running anything.',
    ]),
    evalRun.judgeTasks.length
      ? `<p>${tn(evalRun.judgeScores
        ? 'Judge tasks currently on disk ({0}): {1}. Scores: {2}.'
        : 'Judge tasks currently on disk ({0}): {1}. No `scores.json` yet.', [
        String(evalRun.judgeTasks.length),
        evalRun.judgeTasks.map((name) => c(name)).join(', '),
        evalRun.judgeScores ? c(evalRun.judgeScores) : '',
      ])}</p>`
      : p('<span class="muted">No judge task files on disk yet.</span>'),
    src(['eval/judge/tasks/', 'eval/apply-judge-scores.mjs', 'demo-chat/cli.mjs']),

    h2('The intent eval'),
    p('A second, structural eval asserts the `turn.intent` wires underneath the replies: golden groups of utterances with the '
      + 'kind and `arg.*` payload each one must produce. An unexpected non-`smalltalk` kind fails the turn just like a missing '
      + 'one — a spurious intent is a defect too.'),
    intentEval.exists
      ? p(`Last run: <code>${esc(intentEval.run || '—')}</code>`)
      : p('<span class="muted">`eval/intent/last-run.md` is not present in this tree.</span>'),
    intentEval.rows.length
      ? table(['group', 'pass', 'total', 'rate'], intentEval.rows.map((row) => [c(row.group), esc(row.pass), esc(row.total), esc(row.rate)]))
      : '',
    intentEval.cases.length ? p(`Case files: ${intentEval.cases.map((name) => c(name)).join(', ')}.`) : '',
    src([intentEval.mdPath, 'eval/intent/README.md', 'eval/intent/run-intent-eval.mjs']),

    h2('The no-LLM metrics'),
    p('Two scorers run without a neural model: a Kneser-Ney n-gram <b>fluency</b> LM (built offline into sqlite by '
      + '`tools/build-ngram-lm.py`, read by `eval/metrics/fluency.mjs`) and a VSA <b>coherence</b> metric that compares the reply '
      + 'vector against the turn context (built by `tools/build-vsa-index.py`, read by `eval/metrics/coherence.mjs`). Their '
      + 'thresholds are data, not code:'),
    ...metrics.map((file) => [
      h3(file.path),
      table(['wire', 'type', 'settings'], [
        ...file.policies
          .filter((wire) => wire.type === 'eval.metric_policy' || wire.type === 'eval.fluency_policy')
          .map((wire) => [
            c(attrFirst(wire, 'name')),
            c(wire.type),
            Object.entries(wire.attrs)
              .filter(([key]) => key.startsWith('param.') || ['kind', 'weight', 'order', 'discount'].includes(key))
              .map(([key, values]) => `${c(key)}=${esc(values.map((raw) => String(raw).replace(/^"|"$/g, '')).join('|'))}`)
              .join('<br>'),
          ]),
        ...file.policies
          .filter((wire) => wire.type === 'eval.intent_frame' || wire.type === 'eval.penalty')
          .map((wire) => [
            c(attrFirst(wire, 'name') || wire.id),
            c(wire.type),
            Object.entries(wire.attrs)
              .filter(([key]) => !['core.source'].includes(key))
              .map(([key, values]) => `${c(key)}=${esc(values.slice(0, 8).map((raw) => String(raw).replace(/^"|"$/g, '')).join('|'))}${values.length > 8 ? ` (+${values.length - 8})` : ''}`)
              .join('<br>'),
          ]),
      ]),
      file.wires.length,
    ].join('\n')),
    src(metrics.map((file) => file.path)),
    p('What the two metrics are for, in one line each: <b>fluency</b> asks "is this sentence like language at all" '
      + '(perplexity-style, normalised by length, and damping so a short honest "No." is never punished); <b>coherence</b> asks '
      + '"is this sentence about what the turn was about" (reply vector vs. context superposition of targets, QUD, frame and '
      + 'findings, with an intrusion share for alien tokens). Thresholds and weights above come from the repo, so they can be '
      + 'tuned as data.'),
    docs.vsaMetrics.exists || docs.fluencyMetrics.exists
      ? p(`Design rationale: ${docs.vsaMetrics.exists ? c(docs.vsaMetrics.path) : ''} ${docs.fluencyMetrics.exists ? c(docs.fluencyMetrics.path) : ''}`)
      : note('The design notes <code>docs/design/vsa-metrics.md</code> and <code>docs/design/fluency-metrics.md</code> are not in this tree yet, so this page '
        + 'documents the metrics from the code and the policy wires that are actually present.', 'warn'),
    src(['eval/metrics/fluency.mjs', 'eval/metrics/coherence.mjs', 'tools/build-ngram-lm.py', 'tools/build-vsa-index.py']),

    h2('Running it'),
    pre('npm run eval:chat\nnode eval/run-eval.mjs [--cases all|id1,id2] [--strategies all|csv] [--nlu csv] [--seed N]\n'
      + 'node eval/intent/run-intent-eval.mjs\nnpm run eval:judge:apply\n'
      + 'node tools/build-ngram-lm.py …   # build the fluency LM (offline, python)\nnode tools/build-vsa-index.py …  # build the VSA index (offline, python)'),
    src(['package.json', 'demo-chat/cli.mjs']),
  ].join('\n');

  return {
    file: 'eval.html',
    title: 'Evaluation',
    subtitle: 'File-based chat cases with strict no-LLM auto-checks, an optional judge, a structural intent eval and two no-LLM metrics.',
    body,
  };
}

// ---------------------------------------------------------------------------------------------
// Page: failure classes (defect → mechanism)
// ---------------------------------------------------------------------------------------------
function pageQuality(ctx) {
  const { failures, docs } = ctx;

  const verify = (needle, file) => {
    const abs = join(REPO_ROOT, file);
    if (!existsSync(abs)) return { ok: false, why: `${file} missing` };
    const ok = readText(abs).includes(needle);
    return { ok, why: ok ? '' : `\`${needle}\` not found in ${file}` };
  };

  const mechanisms = [
    ['D1 — keyword retrieval wins over semantics', 'Retrieval salience policy: definition-first routing, gates, filters, score floors', 'knowledge/rules/retrieval/salience.sop', 'salience.rule', [
      ['salience.rule', 'knowledge/rules/retrieval/salience.sop'],
      ['definition_first', 'knowledge/rules/retrieval/salience.sop'],
      ['salience', 'src/knowledge/catalog.mjs'],
    ]],
    ['D2 — the answer is off-topic / about the previous turn', 'Target coherence + no-referent constraints (`require_target_coherence`, `no_answer_without_referent`) and referent provenance in `turn.entity`', 'knowledge/rules/discourse/constraints.sop', 'require_target_coherence', [
      ['require_target_coherence', 'knowledge/rules/discourse/constraints.sop'],
      ['no_answer_without_referent', 'knowledge/rules/discourse/constraints.sop'],
      ['turnTargets', 'src/rewriters/transforms.mjs'],
    ]],
    ['D3 — social turns answered with a dataset fact', '`social_intents_never_use_findings` + `salience.rule` retrieval gates on social intents + warm acknowledgement patterns', 'knowledge/rules/discourse/constraints.sop', 'social_intents_never_use_findings', [
      ['social_intents_never_use_findings', 'knowledge/rules/discourse/constraints.sop'],
      ['ack_praise', 'knowledge/rules/discourse/patterns.sop'],
      ['allowsRetrieval', 'src/knowledge/catalog.mjs'],
    ]],
    ['D4 — the assistant answers a transformation instruction it cannot do', '`instruct_transform` marks `arg.supported=false`; `decline_unsupported_instruction` answers with an honest decline', 'knowledge/rules/intent/patterns.sop', 'arg.supported=false', [
      ['instruct_transform', 'knowledge/rules/intent/patterns.sop'],
      ['decline_unsupported_instruction', 'knowledge/rules/discourse/constraints.sop'],
      ['move=decline', 'knowledge/rules/discourse/patterns.sop'],
    ]],
    ['D5 — a repeated passage or a repeated opener', 'Anti-repeat family (`no_repeat_source_wire`, `no_repeat_entity_attr_val`, `no_repeat_clause`, `no_repeat_near_clause`) + `rotate_pattern` / `rotate_opener`', 'knowledge/rules/discourse/constraints.sop', 'no_repeat_near_clause', [
      ['no_repeat_source_wire', 'knowledge/rules/discourse/constraints.sop'],
      ['rotate_opener', 'knowledge/rules/discourse/constraints.sop'],
      ['guardClauses', 'src/rewriters/transforms.mjs'],
    ]],
    ['D6 — an invented entity answered with a plausible fact', 'Honest abstention path (`solve.honest_unknown`), replan rule `replan_unknown_entity`, and the proof-checker\'s UNKNOWN status', 'knowledge/rules/decision-table/tables.sop', 'replan_unknown_entity', [
      ['solve.honest_unknown', 'knowledge/tools/ops.sop'],
      ['replan_unknown_entity', 'knowledge/rules/decision-table/tables.sop'],
      ['UNKNOWN', 'src/core/proof-checker.mjs'],
    ]],
    ['D7 — a dry one-fact answer', 'Replan `replan_anti_boredom` + `explore.serendipity` + the `min_rich_findings` preference', 'knowledge/rules/decision-table/tables.sop', 'replan_anti_boredom', [
      ['replan_anti_boredom', 'knowledge/rules/decision-table/tables.sop'],
      ['explore.serendipity', 'knowledge/tools/ops.sop'],
      ['min_rich_findings', 'knowledge/preferences/style.sop'],
    ]],
    ['D8 — the answer lost the point of the turn (no acknowledgement of a memory claim)', '`plan_remember_user` + `memory.consolidate` + the `ack_remember` move', 'knowledge/rules/decision-table/tables.sop', 'plan_remember_user', [
      ['plan_remember_user', 'knowledge/rules/decision-table/tables.sop'],
      ['memory.consolidate', 'knowledge/tools/ops.sop'],
      ['ack_remember', 'knowledge/rules/discourse/patterns.sop'],
    ]],
    ['D9 — dataset voice leaks into the agent\'s own voice', 'The `dataset_voice` penalty cues and the answer-cue salience filters', 'knowledge/rules/eval/metrics-coherence.sop', 'dataset_voice', [
      ['dataset_voice', 'knowledge/rules/eval/metrics-coherence.sop'],
      ['answer_cue', 'knowledge/rules/retrieval/salience.sop'],
    ]],
    ['D10 — a follow-up question re-opens retrieval instead of confirming', 'The `epistemic_check` intent + `memory.confirm_last` op + `confirm_last_claim` constraint', 'knowledge/rules/intent/patterns.sop', 'epistemic_check', [
      ['epistemic_check', 'knowledge/rules/intent/patterns.sop'],
      ['memory.confirm_last', 'knowledge/tools/ops.sop'],
      ['confirm_last_claim', 'knowledge/rules/discourse/constraints.sop'],
    ]],
    ['D11 — verbatim repetition across turns (the anti-repeat baseline)', '`no_repeat_source_wire` with `unless=final_answer`/`unless=reask_reformat` exemptions, so a legitimate re-ask still gets its answer', 'knowledge/rules/discourse/constraints.sop', 'no_repeat_source_wire', [
      ['no_repeat_source_wire', 'knowledge/rules/discourse/constraints.sop'],
      ['reask_reformat', 'src/rewriters/transforms.mjs'],
    ]],
    ['D12 — an opaque token answered with an unrelated fact', '`clarify_when_nothing_resolved` fallback + the `clarify` move + `pref.clarifications=eager`', 'knowledge/rules/discourse/constraints.sop', 'clarify_when_nothing_resolved', [
      ['clarify_when_nothing_resolved', 'knowledge/rules/discourse/constraints.sop'],
      ['move=clarify', 'knowledge/rules/discourse/patterns.sop'],
      ['pref.clarifications', 'knowledge/preferences/style.sop'],
    ]],
  ];

  const rows = mechanisms.map(([failure, mechanism, file, needle, evidence]) => {
    const checks = evidence.map(([needleText, path]) => ({ ...verify(needleText, path), path, needleText }));
    const landed = checks.every((check) => check.ok);
    return [
      failure,
      mechanism,
      c(file),
      landed ? pill('landed', 'ok') : pill('partial / pending', 'pending'),
      checks.map((check) => `${check.ok ? 'present' : 'missing'} ${c(check.path)}`).join('<br>'),
    ];
  });

  const body = [
    h2('Where this list comes from'),
    failures.exists
      ? p(`The defect catalogue is parsed from ${c(failures.path)} at build time (${failures.classes.length} headings), so editing that document changes this page.`)
      : note(`<b>docs/quality/failure-analysis-2026-12-01.md is not in this tree yet</b> (the documentation worker has not landed it). `
        + 'The classes below are therefore reconstructed from the repository itself: the failure ids the code and rule files name '
        + '(D1, D2, D9, D11 in `knowledge/rules/eval/metrics-coherence.sop` and `knowledge/rules/discourse/constraints.sop`) plus the '
        + 'three failures the rule files comment on explicitly (the "Magic Mirror" transformation instruction, the "clishee" no-referent '
        + 'turn, the "are you sure?" follow-up). Regenerate the wiki after the document lands and this page will list its actual headings.', 'warn'),
    failures.exists
      ? table(['#', 'class (heading in the doc)', 'first lines'], failures.classes.map((klass, index) => [esc(index + 1), esc(klass.heading), esc(klass.body.slice(0, 320))]))
      : '',
    src([failures.path, 'knowledge/rules/eval/metrics-coherence.sop', 'knowledge/rules/discourse/constraints.sop']),

    h2('Defect → mechanism, verified against the code'),
    p('Each row names the mechanisms that address the class and the exact file where the mechanism lives. The status column is '
      + '<b>computed</b>: every evidence file must exist and contain the named wire or function, otherwise the row is marked '
      + 'partial/pending instead of claiming a fix that is not there.'),
    table(['failure class', 'mechanism', 'primary data file', 'status', 'evidence'], rows),
    src(mechanisms.flatMap((row) => row[4].map(([, path]) => path))),

    h2('Still open'),
    ul([
      'The full 12-class catalogue with transcript turns lives in the quality document; until it lands, the mapping above is the machine-checkable subset.',
      'The two no-LLM metrics (fluency, coherence) score and gate, but are not yet wired into `eval/run-eval.mjs` — see the ' + wiki('roadmap.html', 'roadmap') + ' (M4).',
      'Mining rules/preferences from the datasets (M5) would automate what is still hand-written in `knowledge/rules/**`.',
    ]),
    src(['eval/run-eval.mjs', 'knowledge/rules/eval/']),
  ].join('\n');

  return {
    file: 'quality.html',
    title: 'Failure classes',
    subtitle: 'What went wrong in the real transcripts, and which landed mechanism addresses each class — verified against the files.',
    body,
  };
}

// ---------------------------------------------------------------------------------------------
// Page: roadmap
// ---------------------------------------------------------------------------------------------
function pageRoadmap(ctx) {
  const { docs } = ctx;
  const has = (path) => existsSync(join(REPO_ROOT, path));
  const probe = (path, needle = null) => {
    const abs = join(REPO_ROOT, path);
    if (!existsSync(abs)) return pill('not started', 'pending');
    if (needle && !readText(abs).includes(needle)) return pill('partial', 'pending');
    return pill('landed', 'ok');
  };

  const items = [
    {
      title: 'P1 — plan refinement schema (HTN-style)',
      status: has('schemas/w.s2a.constraint.schema.sop') ? pill('landed', 'ok') : pill('planned', 'pending'),
      body: 'A schema for high-level intermediate plans that are refined step by step until every step is executable, with global '
        + 'constraints/preferences that the current request can override. Today `plan.goal` / `plan.step` / `plan.rewrite` and the '
        + 'decision-table loop already express plan refinement; what is missing is the declarative constraint layer (`constraint.policy` '
        + 'wires) and the schema that validates it. Design: `docs/design/plan-refinement-agy.md` (not in this tree yet) and '
        + '`.tasks/agy-plan-refinement.md`.',
      evidence: ['schemas/w.s2a.constraint.schema.sop', '.tasks/agy-plan-refinement.md'],
    },
    {
      title: 'P2 — request tools (proofread / rewrite / outline / extract)',
      status: has('src/rewriters/text-tools.mjs') ? pill('landed', 'ok') : pill('planned', 'pending'),
      body: 'Request-verb intents and the symbolic tools behind them: rule-based proofreading, template rewriting, extraction and '
        + 'outlining, each with an `op.decl` contract. The DATA half already landed: `knowledge/knowledge/requests/` holds '
        + `${ctx.inventoryRequests} ` + '`k.request.example` wires (summarize, rewrite, extract, outline, qa_context) and the request '
        + 'schema exists. The tools and their intents are the next step.',
      evidence: ['knowledge/knowledge/requests/', 'schemas/w.s2a.requests.schema.sop'],
    },
    {
      title: 'P3 — request datasets',
      status: probe('tools/fetch-request-datasets.mjs'),
      body: 'A small, license-checked sample of `allenai/natural-instructions` tasks per request type, fetched by '
        + '`tools/fetch-request-datasets.mjs` (the `.cache/datasets/natural-instructions/` manifest lists exactly which tasks were '
        + 'pulled). The import path reuses `import-chat-knowledge.mjs` with the same skip rules and header conventions as Dolly/TruthfulQA.',
      evidence: ['tools/fetch-request-datasets.mjs', 'knowledge/knowledge/requests/'],
    },
    {
      title: 'M3 — semantic salience + prefetch (attention working set)',
      status: has('src/vsa/index.mjs') ? pill('partial', 'pending') : pill('planned', 'pending'),
      body: 'Add semantic (not only lexical) salience to retrieval: VSA vectors per wire/entity built offline, a cosine top-k index, '
        + 'and a retrieval-side salience rule combining token hits with similarity. The VSA substrate exists (`src/vsa/`, '
        + '`tools/build-vsa-index.py`, used by the coherence metric); wiring it into the catalog and into a deterministic per-turn '
        + 'working-set prefetch is still open. Design sketch: `.tasks/agy-no-llm-metrics.md`, `.tasks/deepseek-pack-kb.md` part 3.',
      evidence: ['src/vsa/index.mjs', 'tools/build-vsa-index.py'],
    },
    {
      title: 'M4 — metrics integrated into the eval report',
      status: probe('eval/run-eval.mjs', 'fluency'),
      body: 'Show the fluency and coherence scores next to the auto tallies — per checked turn in `response.md`, per case/strategy '
        + 'aggregates in `last-run.md`, and in `/eval` even when no LLM judge has run. The scorers and their policy wires exist; '
        + '`eval/run-eval.mjs` does not call them yet.',
      evidence: ['eval/metrics/fluency.mjs', 'eval/metrics/coherence.mjs', 'eval/run-eval.mjs'],
    },
    {
      title: 'M5 — rule/preference mining loop',
      status: pill('planned', 'pending'),
      body: 'Analyse the datasets, propose rule/preference wires (agent.pref, discourse.constraint, intent.pattern candidates), '
        + 'auto-validate them with the metrics and the eval cases, and promote only what passes — no LLM in the loop. '
        + 'Design questions in `.tasks/agy-no-llm-metrics.md`.',
      evidence: ['.tasks/agy-no-llm-metrics.md'],
    },
    {
      title: 'Phase B — strategy migrations',
      status: pill('planned', 'pending'),
      body: 'Finish the migration to one reply tool: externalize the guided-synthesis and episodic-qud rule files (both are comment-only '
        + 'placeholders today), then delete the Phase A alias `discourse.compose_and_realize`. The `chat.reply` op and the op.decl '
        + 'parity check are already in place.',
      evidence: ['knowledge/rules/guided-synthesis/rules.sop', 'knowledge/rules/episodic-qud/rules.sop', 'knowledge/tools/ops.sop'],
    },
    {
      title: 'pack:kb — pre-built sqlite knowledge artifact',
      status: has('tools/pack-sqlite.mjs') ? pill('landed', 'ok') : pill('planned', 'pending'),
      body: 'Compile the whole knowledge tree into one pre-indexed sqlite file for instant demo boot, with a freshness check '
        + 'against the primary `.sop` files\' mtimes and a fallback to the lazy path when stale. `.sop` stays the auditable primary '
        + 'form; the pack is a git-ignored build artifact. Spec: `.tasks/deepseek-pack-kb.md`.',
      evidence: ['tools/pack-sqlite.mjs', 'src/storage/sqlite-store.mjs'],
    },
    {
      title: 'Attention working set (prefetch)',
      status: pill('planned', 'pending'),
      body: 'The owner\'s critique of pure lazy loading, recorded honestly: per-word reactive loading is shallow (it fails on paraphrase, '
        + 'multi-hop questions and topical context). The direction is a bounded, deterministic per-turn active set built BEFORE the '
        + 'strategy runs: session focus/topics, intent targets from `turn.intent`, one-hop graph expansion from the active entities, '
        + 'FTS fallback for paraphrase.',
      evidence: ['.tasks/deepseek-pack-kb.md'],
    },
    {
      title: 'Test harvest',
      status: pill('ongoing'),
      body: 'Keep turning found defects into regression tests (`test/*.test.mjs`): the oracle types, the citation guarantee, the '
        + 'intent layer, the chat tool, the eval infra, the metrics and the SKW export all have one.',
      evidence: ['test/'],
    },
  ];

  const body = [
    h2('How to read this list'),
    p('Every item is marked with a status this build verified: <b>landed</b> (the artifact is in the tree), <b>partial</b> (part of it '
      + 'is), <b>planned</b> (only the design note exists). Nothing here is a promise; it is the queue.'),
    table(['item', 'status', 'evidence present in the tree'], items.map((item) => [
      esc(item.title),
      item.status,
      item.evidence.map((path) => `${has(path) ? 'present' : 'missing'} ${c(path)}`).join('<br>'),
    ])),
    src(['package.json', 'docs/design/', '.tasks/']),

    ...items.map((item) => [h3(item.title, `roadmap-${item.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`), p(item.body)].join('\n')),

    h2('The design documents'),
    table(['document', 'in this tree?'], [
      [c('docs/design/plan-refinement-agy.md'), docs.planRefinement.exists ? pill('present', 'ok') : pill('not yet', 'pending')],
      [c('docs/design/intent-layer.md'), docs.intentLayer.exists ? pill('present', 'ok') : pill('not yet', 'pending')],
      [c('docs/design/agy-chattool-design-review.md'), docs.chatTool.exists ? pill('present', 'ok') : pill('not yet', 'pending')],
      [c('docs/design/no-llm-metrics-agy.md'), docs.noLlmMetrics.exists ? pill('present', 'ok') : pill('not yet', 'pending')],
      [c('docs/design/vsa-metrics.md'), docs.vsaMetrics.exists ? pill('present', 'ok') : pill('not yet', 'pending')],
      [c('docs/design/fluency-metrics.md'), docs.fluencyMetrics.exists ? pill('present', 'ok') : pill('not yet', 'pending')],
      [c('docs/design/attention.md'), docs.attention ? (docs.attention.exists ? pill('present', 'ok') : pill('not yet', 'pending')) : pill('not yet', 'pending')],
      [c('docs/design/phase-b-common-reply.md'), docs.phaseB.exists ? pill('present', 'ok') : pill('not yet', 'pending')],
      [c('docs/quality/failure-analysis-2026-12-01.md'), docs.failureAnalysis.exists ? pill('present', 'ok') : pill('not yet', 'pending')],
    ]),
    p('The design docs are authored by other workers in this repo. This page only claims what the tree actually contains at '
      + 'generation time; regenerate when they land.'),
    src(['docs/design/', 'docs/quality/']),
  ].join('\n');

  return {
    file: 'roadmap.html',
    title: 'Roadmap',
    subtitle: 'The honest future list, with the status of every artifact verified at build time.',
    body,
  };
}

// ---------------------------------------------------------------------------------------------
// Inline markdown: `code` → <code>code</code> outside <pre> blocks (page prose is written with
// backticks; every data-derived string is escaped before this runs).
// ---------------------------------------------------------------------------------------------
/** Escape the content of an inline code span (keeps entities that are already escaped). */
function escapeCode(text) {
  return String(text)
    .replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function mdInline(html) {
  const segments = String(html).split(/(<pre>[\s\S]*?<\/pre>)/);
  return segments.map((segment, index) => {
    if (index % 2 === 1) return segment;
    let out = '';
    let i = 0;
    while (i < segment.length) {
      if (segment[i] === '`') {
        const end = segment.indexOf('`', i + 1);
        if (end > i) {
          out += `<code>${escapeCode(segment.slice(i + 1, end))}</code>`;
          i = end + 1;
          continue;
        }
      }
      out += segment[i];
      i += 1;
    }
    return out;
  }).join('');
}

/** Schema files the synthesizer's SchemaValidator loads (parsed from src/index.mjs). */
function loadSynthesizerSchemas() {
  const text = readText(join(REPO_ROOT, 'src', 'index.mjs'));
  return [...text.matchAll(/SCHEMA_FILE\('([^']+)'\)/g)].map((match) => match[1]);
}

// ---------------------------------------------------------------------------------------------
// The link check: every internal href target must exist; every #anchor must have an id.
// It runs over BOTH language trees, so a missing RO mirror or a stale anchor there also fails.
// ---------------------------------------------------------------------------------------------
/** Resolve `dir` + `target` without touching the file system (posix semantics, no leading slash). */
function resolveRel(dir, target) {
  const out = [];
  for (const part of `${dir}${target}`.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (out.length && out[out.length - 1] !== '..') out.pop();
      else out.push('..');
    } else out.push(part);
  }
  return out.join('/');
}

function linkCheck(pages) {
  const byFile = new Map(pages.map((page) => [page.file, page.html]));
  const ids = new Map();
  for (const page of pages) {
    const found = new Set();
    for (const match of page.html.matchAll(/\sid="([^"]+)"/g)) found.add(match[1]);
    ids.set(page.file, found);
  }
  const problems = [];
  for (const page of pages) {
    const dir = page.file.includes('/') ? page.file.slice(0, page.file.lastIndexOf('/') + 1) : '';
    for (const match of page.html.matchAll(/href="([^"]+)"/g)) {
      const href = match[1];
      if (!href || href.startsWith('http') || href.startsWith('//') || href.startsWith('mailto:')) continue;
      const [target, frag] = href.split('#');
      const file = target === '' ? page.file : resolveRel(dir, target);
      if (file.endsWith('style.css')) continue;
      if (file.startsWith('..')) {
        // Escapes docs/wiki/ on purpose (the "all documentation" link back into the viewer).
        if (!existsSync(join(REPO_ROOT, 'docs', 'wiki', file))) {
          problems.push(`${page.file}: href="${href}" → missing file docs/wiki/${file}`);
        }
        continue;
      }
      if (!byFile.has(file)) {
        problems.push(`${page.file}: href="${href}" → missing page ${file}`);
        continue;
      }
      if (frag && !ids.get(file).has(frag)) {
        problems.push(`${page.file}: href="${href}" → missing anchor #${frag} in ${file}`);
      }
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------------------------
// docs/index.html: make the wiki the FIRST manifest item (the only edit this tool makes there).
// ---------------------------------------------------------------------------------------------
const WIKI_MANIFEST_GROUP = `  { group: 'Wiki', items: [
    { id: 'wiki', title: 'Wiki', sub: 'concepts, schemas, tools, strategies', page: 'wiki/index.html' },
  ]},
`;

function ensureDocsIndex() {
  if (!existsSync(INDEX_HTML)) {
    return {
      ok: false,
      message: 'docs/index.html is not in this tree yet (the docs-site worker has not landed it) — '
        + 'the MANIFEST entry for the wiki could not be added. Once docs/index.html exists, re-run '
        + '`node tools/build-wiki.mjs`: it inserts the Wiki group as the first MANIFEST item, idempotently.',
    };
  }
  const original = readText(INDEX_HTML);
  if (original.includes("page: 'wiki/index.html'")) return { ok: true, message: 'docs/index.html already lists the wiki as a MANIFEST item.' };
  const anchor = 'const MANIFEST = [\n';
  const at = original.indexOf(anchor);
  if (at < 0) {
    return { ok: false, message: 'docs/index.html has no `const MANIFEST = [` array — left untouched.' };
  }
  const insertAt = at + anchor.length;
  const next = original.slice(0, insertAt) + WIKI_MANIFEST_GROUP + original.slice(insertAt);
  writeFileSync(INDEX_HTML, next);
  return { ok: true, message: 'docs/index.html: inserted the Wiki group as the first MANIFEST item.' };
}

// ---------------------------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------------------------
export async function buildWiki({ outDir = OUT_DIR, alsoIndex = true } = {}) {
  const schemas = loadSchemas();
  const ops = loadOps();
  const registry = await loadRegistryKeys();
  const inventory = loadKnowledge();
  const ctx = {
    schemas,
    ops,
    registry,
    dt: loadDecisionTable(),
    beam: loadBeam(),
    horn: loadHorn(),
    ensemble: loadEnsemble(),
    placeholders: {
      'guided-synthesis': loadPlaceholderRules('guided-synthesis'),
      'episodic-qud': loadPlaceholderRules('episodic-qud'),
    },
    intents: loadIntentPatterns(),
    cues: loadCues(),
    discourse: loadDiscoursePatterns(),
    constraints: loadDiscourseConstraints(),
    prefs: loadPreferences(),
    salience: loadSalience(),
    worlds: loadWorlds(),
    metrics: loadMetricPolicies(),
    knowledge: inventory,
    cases: loadEvalCases(),
    evalRun: loadEvalRun(),
    intentEval: loadIntentEval(),
    cli: loadCli(),
    pkg: loadPackage(),
    tools: loadToolScripts(),
    docs: probeDocs(),
    synthesizerSchemas: loadSynthesizerSchemas(),
    inventoryRequests: [...inventory.inventory.total.types.entries()]
      .filter(([type]) => type === 'k.request.example')
      .reduce((acc, [, count]) => acc + count, 0),
  };
  ctx.failures = loadFailureClasses(ctx.docs);

  // The builders call `t()` for every heading, paragraph and cell, so they must run AFTER
  // `setLang(lang)`: one pass per language, not one shared template translated at render time.
  const templatePages = () => [
    pageIndex(ctx),
    pagePipeline(ctx),
    pageSchemas(ctx),
    pageStrategies(ctx),
    pageEnsemble(ctx),
    pageDecisionTable(ctx),
    pageBeamKernel(ctx),
    pageHornRegression(ctx),
    pagePlaceholderStrategy(ctx, 'guided-synthesis', {
      subtitle: 'The combined strategy: QUD/utility first, graph activation + proof-checked Horn closure, multi-branch candidate synthesis.',
      steps: [
        'groundCircuit (shared): cues, claims, clauses, entities and intents.',
        'tryResolveQudTurn — a fast QUD follow-up ("the second one", a WSD repair) can answer the turn on its own.',
        'opUtilitySolve — exact arithmetic/units/logic/pragmatics answers take precedence; if it produced a direct fact, episodic assimilation is skipped.',
        'processEpisodicAndQud — otherwise, learn from the turn (paragraph facts, user-taught rules) and track the question under discussion.',
        'If nothing handled the turn: activateTwoStageSubgraph + solvePrimaryFindings + runHornClosure(verifyProofTree) — the same grounding as beam-kernel and horn-regression.',
        'Pick an unused causal/mechanism detail, then a memory bridge, then an unprompted culture lead only when the user opened a topic.',
        'Build 3–4 SSA candidate plans with Circuit.withOverlay + contentHash, dedup clauses against the delivered sentences, validate the constraints, and select the winner.',
        'Write the reply1 wire and record the turn (recordSessionTurn).',
      ],
      notes: p('The rule file is empty on purpose today: the strategy is a JavaScript composition of the shared ops. That is why this page '
        + 'documents the code path rather than a rule table.'),
    }),
    pagePlaceholderStrategy(ctx, 'episodic-qud', {
      subtitle: 'In-session learning of facts and rules, paragraph reading comprehension, and explicit Question-Under-Discussion state.',
      steps: [
        'groundCircuit (shared).',
        'tryResolveQudTurn — resolve an ordinal/result-set follow-up or a conversational WSD repair from session.qud.',
        'opUtilitySolve — exact utility answers win before anything is learned from the turn.',
        'processEpisodicAndQud — compile multi-sentence paragraphs and user-taught conditionals from syntax.* wires into episodic session state, each fact verified by proof-checker.mjs.',
        'If the turn is encyclopedic or general-culture, delegate to GuidedSynthesisStrategy (same ops, same reply policy).',
        'Write the reply1 wire and record the turn.',
      ],
      notes: p('`session.episodic` (rules, facts, derived) and `session.qud` are the state this strategy owns; the CLI shows them with '
        + '`/facts` and the QUD mode in the `/thinking` line. The rule file is a comment-only placeholder until Phase B.'),
    }),
    pageTools(ctx),
    pageIntents(ctx),
    pageDiscourse(ctx),
    pagePreferences(ctx),
    pageKnowledge(ctx),
    pageEval(ctx),
    pageQuality(ctx),
    pageRoadmap(ctx),
  ];

  const registryPages = pageRegistry();
  const renderLanguage = (lang) => {
    setLang(lang);
    return templatePages().map((page) => {
      const title = t(page.title);
      return {
        file: lang === 'ro' ? `ro/${page.file}` : page.file,
        lang,
        title,
        html: shell({
          registry: registryPages,
          active: page.file,
          title,
          subtitle: page.subtitle ? mdInline(t(page.subtitle)) : '',
          body: mdInline(page.body),
        }),
      };
    });
  };

  resetUsage();
  const pagesEn = renderLanguage('en');
  const pagesRo = renderLanguage('ro');
  const pages = [...pagesEn, ...pagesRo];

  const problems = linkCheck(pages);
  if (problems.length) {
    const message = `link check failed (${problems.length} problem${problems.length === 1 ? '' : 's'}):\n  ${problems.join('\n  ')}`;
    throw new Error(message);
  }

  mkdirSync(outDir, { recursive: true });
  mkdirSync(join(outDir, 'ro'), { recursive: true });
  writeFileSync(join(outDir, 'style.css'), CSS);
  const written = [];
  for (const page of pages) {
    writeFileSync(join(outDir, page.file), page.html);
    written.push({ file: page.file, bytes: Buffer.byteLength(page.html) });
  }
  written.push({ file: 'style.css', bytes: Buffer.byteLength(CSS) });

  const indexResult = alsoIndex ? ensureDocsIndex() : { ok: true, message: 'skipped (--no-index)' };

  return { outDir, pages: written, linkProblems: problems, index: indexResult, narrative: narrativeReport(), stats: {
    pages: pagesEn.length,
    schemas: schemas.length,
    types: schemas.reduce((acc, schema) => acc + schema.types.length, 0),
    slots: schemas.reduce((acc, schema) => acc + schema.types.reduce((a, type) => a + type.slots.length, 0), 0),
    ops: ops.length,
    knowledgeWires: inventory.inventory.total.wires,
    knowledgeFiles: inventory.inventory.total.files,
  } };
}

async function main(argv = process.argv.slice(2)) {
  const checkOnly = argv.includes('--check');
  const outDir = checkOnly ? mkdtempSync(join(tmpdir(), 's2a-wiki-')) : OUT_DIR;
  const result = await buildWiki({ outDir, alsoIndex: !checkOnly });
  const where = checkOnly ? outDir : rel(result.outDir);
  const en = result.pages.filter((page) => !page.file.startsWith('ro/'));
  const ro = result.pages.filter((page) => page.file.startsWith('ro/'));
  const lines = [
    `sop-to-action wiki → ${where}/  (en: ${en.length - 1} pages, ro: ${ro.length} pages, shared style.css)`,
    ...en.map((page) => `  ${page.file.padEnd(34)} ${String(page.bytes).padStart(8)} bytes`),
    ...ro.map((page) => `  ${page.file.padEnd(34)} ${String(page.bytes).padStart(8)} bytes`),
    '',
    `link check: ${result.linkProblems.length === 0 ? 'ok — every internal href and anchor resolves in both languages' : `${result.linkProblems.length} broken link(s)`}`,
    `ro narrative: ${result.narrative.translated}/${result.narrative.entries} strings translated, ${result.narrative.used} used`
      + (result.narrative.stale.length ? `, ${result.narrative.stale.length} stale (see tools/wiki-strings-ro/)` : '')
      + (result.narrative.misses.length
        ? `, ${result.narrative.misses.length} string(s) rendered as stored (cue lists, quoted replies, identifiers)`
        : ''),
    `data: ${result.stats.schemas} schema files, ${result.stats.types} wire types, ${result.stats.slots} slot keys, `
      + `${result.stats.ops} ops, ${result.stats.knowledgeWires} knowledge wires in ${result.stats.knowledgeFiles} files`,
    `docs/index.html: ${result.index.message}`,
  ];
  console.log(lines.join('\n'));
  if (checkOnly) return;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
