import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrFirst, attrValues, formatSop, parseSop } from '../core/sop.mjs';
import { STOP_WORDS } from '../knowledge/lemmatize.mjs';
import { resolvedConstraints } from '../knowledge/preferences.mjs';
import { splitSentencesClean } from '../nlu/reader.mjs';
import { cosineInt8 } from '../vsa/hdc.mjs';

/**
 * Request-type text tools as data-driven ops: proofread, summarize, rewrite, outline, extract.
 *
 * Every rule (correction, register pattern, extraction type, request header) lives in
 * knowledge/rules/plan/text-corrections.sop; this module holds only detectors and string
 * plumbing (charCode loops, no regexes, no free generation). Each op reads its payload from the
 * turn (see resolvePayload), writes ONE artifact finding plus trace findings, and lets
 * `chat.reply` realize it verbatim under the `output_discipline` constraint P1 resolves.
 */

export const TEXT_DATA_FILE = fileURLToPath(
  new URL('../../knowledge/rules/plan/text-corrections.sop', import.meta.url),
);

export const EMPTY_EXTRACTION_KIND = 'extraction_empty';

/** Finding kinds that carry an artifact reply, including a successful empty extraction. */
export const ARTIFACT_KINDS = new Set([
  'proofread_result',
  'summary_result',
  'rewrite_result',
  'outline_result',
  'extracted_item',
  EMPTY_EXTRACTION_KIND,
  'formatted_output',
  'narrative_result',
]);

/** Trace kinds: one wire per applied rule, never realized as prose. */
export const TEXT_TRACE_KINDS = new Set(['proofread_edit', 'rewrite_change']);

// =============================================================================
// Data (knowledge/rules/plan/text-corrections.sop)
// =============================================================================

const dataCache = new Map();

/**
 * Parse + strictly validate the text-tool rule data. The file carries its own closed schema
 * (`core.type` / `core.slot` wires), so a typo in the data fails loudly here instead of silently
 * disabling a rule.
 */
export function loadTextData({ filePath = TEXT_DATA_FILE, cache = true } = {}) {
  if (cache && dataCache.has(filePath)) return dataCache.get(filePath);
  if (!existsSync(filePath)) {
    const empty = { corrections: [], rewrites: [], extractTypes: [], requestCues: new Set() };
    if (cache) dataCache.set(filePath, empty);
    return empty;
  }
  const wires = parseSop(readFileSync(filePath, 'utf8'));
  const data = compileTextData(wires);
  if (cache) dataCache.set(filePath, data);
  return data;
}

export const TEXT_RULE_TYPES = new Set([
  'core.module', 'core.type', 'core.slot',
  'text.correction', 'text.rewrite_pattern', 'text.extract_type', 'text.request_cue', 'text.layout',
]);

/** Compile rules from a captured SOP snapshot supplied by an interpreter. */
export function compileTextData(wires) {
  const validator = new SchemaValidator();
  validator.loadSchemaText(formatSop(wires.filter((wire) => wire.type.startsWith('core.'))));
  const checked = validator.validate(wires, { strictUnknownTypes: true });
  if (!checked.ok) throw new Error(`Invalid text-tool rule snapshot: ${JSON.stringify(checked.violations.slice(0, 5))}`);
  const layouts = wires.filter((wire) => wire.type === 'text.layout');
  if (layouts.length !== 1) throw new Error('Expected one text layout in rule snapshot');
  const [layout] = layouts;
  const corrections = wires.filter((w) => w.type === 'text.correction');
  const extractTypes = wires.filter((w) => w.type === 'text.extract_type');
  for (const wire of corrections) {
    const detector = attrFirst(wire, 'detect', 'phrase');
    const forms = attrValues(wire, 'form');
    const tokenRule = detector === 'phrase' || detector === 'exact_token';
    if ((tokenRule && (!attrFirst(wire, 'from') || attrFirst(wire, 'to') === undefined))
      || (detector === 'context_form' && (new Set(forms).size !== 2 || forms.length !== 2
        || !attrValues(wire, 'starts_with').length))
      || (detector === 'sentence_period' && !attrFirst(wire, 'to'))) {
      throw new Error(`Incomplete text correction ${wire.id}`);
    }
  }
  const defaults = extractTypes.filter((wire) => attrFirst(wire, 'default') === 'true');
  if (defaults.length !== 1) throw new Error('Expected one default extraction type in rule snapshot');
  for (const wire of extractTypes) {
    if (attrFirst(wire, 'detect') === 'digit_width' && !attrFirst(wire, 'width')) {
      throw new Error(`Missing token width in ${wire.id}`);
    }
  }

  const rewrites = wires.filter((w) => w.type === 'text.rewrite_pattern');
  const cues = wires.filter((w) => w.type === 'text.request_cue');
  return {
    layout: {
      abbreviations: new Set(attrValues(layout, 'abbreviation').map((value) => String(value).toLowerCase())),
      sentenceBreaks: attrValues(layout, 'sentence_break'),
      decimalBreak: attrFirst(layout, 'decimal_break', ''),
      unspacedBreaks: attrValues(layout, 'unspaced_break'),
      bullets: attrValues(layout, 'bullet'),
      numberMarkers: attrValues(layout, 'number_marker'),
      numberTemplate: attrFirst(layout, 'number_template'),
      bulletTemplate: attrFirst(layout, 'bullet_template'),
    },
    defaultExtraction: attrFirst(defaults[0], 'name'),
    corrections: corrections.map((w) => ({
      rule: attrFirst(w, 'rule'),
      stage: attrFirst(w, 'stage', 'spell'),
      detect: attrFirst(w, 'detect', 'phrase'),
      from: attrFirst(w, 'from', ''),
      to: attrFirst(w, 'to', ''),
      except: attrValues(w, 'except').map((v) => String(v).toLowerCase()),
      forms: attrValues(w, 'form').map((v) => String(v).toLowerCase()),
      startsWith: attrValues(w, 'starts_with').map((v) => String(v).toLowerCase()),
      markers: attrValues(w, 'marker'),
      minNext: Number(attrFirst(w, 'min_next', 1)),
    })),
    rewrites: rewrites.map((w) => ({
      name: attrFirst(w, 'name'),
      register: attrFirst(w, 'register', 'formal'),
      from: attrFirst(w, 'from', ''),
      to: attrFirst(w, 'to', ''),
    })),
    extractTypes: extractTypes.map((w) => ({
      name: attrFirst(w, 'name'),
      detect: attrFirst(w, 'detect', 'sentence'),
      words: attrValues(w, 'word').map((v) => String(v).toLowerCase()),
      width: Number(attrFirst(w, 'width', 0)),
      empty: attrFirst(w, 'empty'),
    })),
    requestCues: new Set(cues.map((w) => String(attrFirst(w, 'value')))),
  };

}

// =============================================================================
// Zero-regex string plumbing
// =============================================================================

function isDigitChar(ch) {
  const c = ch ? ch.charCodeAt(0) : 0;
  return c >= 48 && c <= 57;
}

function isWordChar(ch) {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  if (c >= 48 && c <= 57) return true;
  if (c === 45 || c === 95) return true;
  if (c === 39 || c === 8217) return true; // ' and ’
  return ch.toLowerCase() !== ch.toUpperCase();
}

/** Word tokens with their offsets: `[{ t, start, end }]`. Apostrophes stay inside a word. */
export function wordTokens(text) {
  const s = String(text ?? '');
  const out = [];
  let start = -1;
  for (let i = 0; i < s.length; i++) {
    if (isWordChar(s[i])) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      out.push({ t: s.slice(start, i), start, end: i });
      start = -1;
    }
  }
  if (start >= 0) out.push({ t: s.slice(start, s.length), start, end: s.length });
  return out;
}

function startsWithBullet(line, layout) {
  const s = String(line ?? '').trimStart();
  for (const m of layout.bullets) if (s.startsWith(m)) return true;
  return false;
}

/** `1. `, `2) `, `- `: a line that already carries a list marker. */
function hasListMarker(line, layout) {
  const s = String(line ?? '').trimStart();
  if (startsWithBullet(s, layout)) return true;
  let i = 0;
  while (i < s.length && isDigitChar(s[i])) i += 1;
  if (i === 0) return false;
  return layout.numberMarkers.includes(s[i]);
}

/** Uppercase the FIRST character of `ch` and leave the rest alone ("do not" -> "Do not"). */
function capitalizeFirst(ch) {
  if (!ch) return ch;
  const head = String(ch).charAt(0);
  const up = head.toUpperCase();
  return up.length === head.length ? up + String(ch).slice(1) : ch;
}

/** Replace a token sequence (case-insensitive) keeping the match's leading capitalization. */
function replacePhrase(text, from, to) {
  const fromTokens = wordTokens(from).map((t) => t.t.toLowerCase());
  if (!fromTokens.length) return { text, count: 0 };
  const toText = String(to ?? '');
  let out = String(text ?? '');
  let count = 0;
  for (let pass = 0; pass < 5; pass++) {
    const tokens = wordTokens(out);
    let hit = null;
    for (let i = 0; i + fromTokens.length <= tokens.length; i++) {
      let ok = true;
      for (let k = 0; k < fromTokens.length; k++) {
        if (tokens[i + k].t.toLowerCase() !== fromTokens[k]) { ok = false; break; }
      }
      if (ok) { hit = { i, n: fromTokens.length }; break; }
    }
    if (!hit) break;
    const first = tokens[hit.i];
    const last = tokens[hit.i + hit.n - 1];
    const original = out.slice(first.start, last.end);
    let replacement = toText;
    const lead = first.t.charAt(0);
    if (lead === capitalizeFirst(lead) && lead !== lead.toLowerCase()) {
      replacement = capitalizeFirst(replacement);
    }
    // Keep the original's own capitalization when the whole match was upper case.
    if (original === original.toUpperCase() && original !== original.toLowerCase()) {
      replacement = replacement.toUpperCase();
    }
    out = out.slice(0, first.start) + replacement + out.slice(last.end);
    count += 1;
  }
  return { text: out, count };
}

function collapseDoubleSpaces(text) {
  const s = String(text ?? '');
  let out = '';
  let count = 0;
  let run = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === ' ' || ch === '\t') {
      run += 1;
      if (run > 1) { count += 1; continue; }
      out += ch;
    } else {
      run = 0;
      out += ch;
    }
  }
  return { text: out, count };
}

function stripSpaceBeforePunctuation(text, markers) {
  const s = String(text ?? '');
  const punct = new Set(markers);
  let out = '';
  let count = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (punct.has(ch)) {
      while (out.endsWith(' ') || out.endsWith('\t')) {
        out = out.slice(0, -1);
        count += 1;
      }
    }
    out += ch;
  }
  return { text: out, count };
}

function collapseDoubledWords(text) {
  const s = String(text ?? '');
  const tokens = wordTokens(s);
  if (tokens.length < 2) return { text: s, count: 0 };
  const drop = new Set();
  let count = 0;
  for (let i = 1; i < tokens.length; i++) {
    if (tokens[i].t.toLowerCase() !== tokens[i - 1].t.toLowerCase()) continue;
    // Only prose words: a repeated single letter ("a a") or a number ("2 2") is left alone.
    if (tokens[i].t.length < 2) continue;
    drop.add(tokens[i].start);
    count += 1;
  }
  if (!count) return { text: s, count: 0 };
  let out = '';
  let cursor = 0;
  for (const tok of tokens) {
    if (!drop.has(tok.start)) continue;
    // Drop the token and the whitespace that introduced it.
    let from = tok.start;
    while (from > cursor && (s[from - 1] === ' ' || s[from - 1] === '\t')) from -= 1;
    out += s.slice(cursor, from);
    cursor = tok.end;
  }
  out += s.slice(cursor);
  return { text: out, count };
}

function replaceExactToken(text, from, to) {
  const s = String(text ?? '');
  const tokens = wordTokens(s);
  let out = '';
  let cursor = 0;
  let count = 0;
  for (const tok of tokens) {
    if (tok.t !== from) continue;
    out += s.slice(cursor, tok.start) + to;
    cursor = tok.end;
    count += 1;
  }
  out += s.slice(cursor);
  return { text: out, count };
}

/** Drop a leading list marker (`- `, `* `, `• `, `1. `, `2) `) so a re-outlined item is not doubled. */
function stripListMarker(line, layout) {
  const s = String(line ?? '').trim();
  if (!hasListMarker(s, layout)) return s;
  for (const m of layout.bullets) if (s.startsWith(m)) return s.slice(m.length).trim();
  let i = 0;
  while (i < s.length && isDigitChar(s[i])) i += 1;
  let j = i;
  while (j < s.length && layout.numberMarkers.includes(s[j])) j += 1;
  return s.slice(j).trim();
}

function capitalizeSentenceStarts(text, markers) {
  const s = String(text ?? '');
  let out = '';
  let needCap = true;
  let count = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (markers.includes(ch)) {
      needCap = true;
      out += ch;
      continue;
    }
    if (!needCap) {
      out += ch;
      continue;
    }
    if (isWordChar(ch)) {
      const up = capitalizeFirst(ch);
      if (up !== ch) count += 1;
      out += up;
      needCap = false;
      continue;
    }
    // A quote/paren/bullet before the first word keeps the sentence start pending: the word that
    // follows is what gets capitalized.
    out += ch;
  }
  return { text: out, count };
}

function ensureTerminalMarker(text, markers, terminal) {
  const s = String(text ?? '').trim();
  if (!s) return { text: s, count: 0 };
  if (markers.some((marker) => s.endsWith(marker))) return { text: s, count: 0 };
  return { text: `${s}${terminal}`, count: 1 };
}

function selectContextForm(text, { forms, startsWith, except, minNext }) {
  const s = String(text ?? '');
  const tokens = wordTokens(s);
  const skip = new Set(except);
  const edits = [];
  for (let i = 0; i + 1 < tokens.length; i++) {
    const low = tokens[i].t.toLowerCase();
    if (!forms.includes(low)) continue;
    const next = tokens[i + 1].t.toLowerCase();
    if (next.length < minNext) continue;
    const prefixMatches = startsWith.some((prefix) => next.startsWith(prefix));
    const want = forms[Number(prefixMatches !== skip.has(next))];
    if (want === low) continue;
    edits.push({ start: tokens[i].start, end: tokens[i].end, to: want });
  }
  let out = s;
  for (let i = edits.length - 1; i >= 0; i--) {
    const e = edits[i];
    const original = out.slice(e.start, e.end);
    const replacement = original.charAt(0) === original.charAt(0).toUpperCase()
      ? capitalizeFirst(e.to) : e.to;
    out = out.slice(0, e.start) + replacement + out.slice(e.end);
  }
  return { text: out, count: edits.length };
}

/** Run one `text.correction` rule over `text`; returns `{ text, count }`. */
export function applyCorrectionRule(text, rule) {
  const detect = rule.detect || 'phrase';
  if (detect === 'phrase') return replacePhrase(text, rule.from, rule.to);
  if (detect === 'doubled') return collapseDoubledWords(text);
  if (detect === 'double_space') return collapseDoubleSpaces(text);
  if (detect === 'space_before_punct') return stripSpaceBeforePunctuation(text, rule.markers);
  if (detect === 'exact_token') return replaceExactToken(text, rule.from, rule.to);
  if (detect === 'sentence_capital') return capitalizeSentenceStarts(text, rule.markers);
  if (detect === 'sentence_period') return ensureTerminalMarker(text, rule.markers, rule.to);
  if (detect === 'context_form') return selectContextForm(text, rule);
  return { text, count: 0 };
}

/**
 * Apply the rules of the given stages in data order and return the corrected text with the
 * trace of what fired (`[{ rule, stage, count }]`). Deterministic: same input, same edits.
 */
export function proofreadText(text, data, { stages = ['spell', 'grammar', 'style'] } = {}) {
  let out = String(text ?? '');
  const edits = [];
  for (const stage of stages) {
    for (const rule of data.corrections) {
      if (rule.stage !== stage) continue;
      const res = applyCorrectionRule(out, rule);
      if (!res.count) continue;
      out = res.text;
      edits.push({ rule: rule.rule, stage, count: res.count });
    }
  }
  return { text: out, edits };
}

/** Rewrite one register: apply every pattern of `register` in data order. */
export function rewriteRegister(text, data, register = 'formal') {
  let out = String(text ?? '');
  const applied = [];
  for (const p of data.rewrites) {
    if (p.register !== register) continue;
    const res = replacePhrase(out, p.from, p.to);
    if (!res.count) continue;
    out = res.text;
    applied.push({ name: p.name, count: res.count });
  }
  return { text: out, applied };
}

/** Does a sentence carry evidence for an extraction type? (data detectors only) */
export function extractMatches(sentence, type) {
  const s = String(sentence ?? '');
  if (!type) return false;
  if (type.detect === 'sentence') return s.trim().length > 0;
  const tokens = wordTokens(s);
  if (type.detect === 'digits') return tokens.some((t) => isDigitChar(t.t.charAt(0)));
  if (type.detect === 'digit_width') return tokens.some((t) => t.t.length === type.width && isDigitChar(t.t.charAt(0)));
  if (type.detect === 'token_member') {
    const words = new Set(type.words);
    return tokens.some((t) => words.has(t.t.toLowerCase()));
  }
  if (type.detect === 'initial_uppercase') {
    return tokens.some((t, i) => {
      const head = t.t.charAt(0);
      if (head !== head.toUpperCase() || head === head.toLowerCase()) return false;
      return i > 0 || s.trimStart().startsWith(t.t);
    });
  }
  return false;
}

// =============================================================================
// Payload resolution
// =============================================================================

function anaphoric(text) {
  const words = new Set(wordTokens(text).map((t) => t.t.toLowerCase()));
  for (const w of ['that', 'it', 'this', 'those', 'these', 'them']) if (words.has(w)) return true;
  return false;
}

export function allowsImplicitPriorArtifact(text) {
  const raw = String(text ?? '').trim();
  return !raw.endsWith(':') && (anaphoric(raw) || wordTokens(raw).length <= 8);
}

function lastArtifactOf(session) {
  if (session?.lastArtifact?.text) return session.lastArtifact;
  const history = session?.history || [];
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].lastArtifact?.text) return history[i].lastArtifact;
  }
  return null;
}

/** Cut the request header (`Proofread this`) off a payload that carries no colon. */
function stripRequestHeader(text, circuit, data) {
  const s = String(text ?? '');
  let best = null;
  for (const cue of circuit.byType('lex.cue')) {
    if (attrFirst(cue, 'kind') !== 'intent') continue;
    const value = attrFirst(cue, 'value', '');
    if (!data.requestCues.has(value)) continue;
    const token = attrFirst(cue, 'token', '');
    if (!token) continue;
    const low = s.toLowerCase();
    const at = low.indexOf(token.toLowerCase());
    if (at !== 0) continue;
    if (!best || token.length > best.length) best = token;
  }
  if (!best) return null;
  let rest = s.slice(best.length);
  // Drop a leading "this"/"the following"/":" left over from the header.
  const words = wordTokens(rest);
  let cut = 0;
  for (const w of words) {
    const low = w.t.toLowerCase();
    if (low === 'this' || low === 'that' || low === 'following' || low === 'here'
      || low === 'the' || low === 'these' || low === 'in' || low === 'to') {
      cut = w.end;
      continue;
    }
    break;
  }
  rest = rest.slice(cut).trim();
  while (rest.startsWith(':') || rest.startsWith(',')) rest = rest.slice(1).trim();
  return rest;
}

// A claimed binding is authoritative, even when a reference is invalid or contains no text.
export function readBoundPayload(circuit, stepWire) {
  const refs = attrValues(stepWire, 'inputs');
  if (!refs.length) return attrFirst(stepWire, 'input_source') ? { text: '', source: 'bound' } : null;
  const artifacts = refs.map((ref) => circuit.get(ref));
  if (artifacts.some((artifact) => artifact?.type !== 'text.artifact')) return { text: '', source: 'bound' };
  return { text: artifacts.map((artifact) => attrFirst(artifact, 'text', '')).join('\n'), source: 'bound' };
}

/** Interpret legacy raw inputs only at the boundary or when a caller has supplied no plan. */
export function resolvePayload({ circuit, ctx, data = null, stepWire = null, scope = 'auto' }) {
  const bound = readBoundPayload(circuit, stepWire);
  if (bound) return bound;
  const raw = String(ctx?.text ?? '').trim();
  if (scope !== 'prior') {
    const colon = raw.indexOf(':');
    if (colon > 0) {
      const payload = raw.slice(colon + 1).trim();
      if (payload) return { text: payload, source: 'payload' };
    }
    const stripped = stripRequestHeader(raw, circuit, data || loadTextData());
    if (stripped) return { text: stripped, source: 'payload' };
    const sentences = ctx?.discourse?.sentences || [];
    if (sentences.length > 1) {
      const rest = sentences.slice(1).map((s) => s.text).join(' ').trim();
      if (rest) return { text: rest, source: 'payload' };
    }
  }
  const artifact = scope === 'turn' ? null : lastArtifactOf(ctx?.session);
  if (artifact && allowsImplicitPriorArtifact(raw)) {
    return { text: artifact.text, source: 'artifact' };
  }
  return { text: '', source: 'none' };
}

/** An explicit "in N sentences/lines/bullets" request, read off the turn text (0 = not asked). */
export function requestedCount(text) {
  const tokens = wordTokens(text);
  const nouns = new Set(['sentence', 'sentences', 'line', 'lines', 'bullet', 'bullets', 'item', 'items', 'point', 'points']);
  for (let i = 1; i < tokens.length; i++) {
    if (!nouns.has(tokens[i].t.toLowerCase())) continue;
    const prev = tokens[i - 1].t;
    if (!isDigitChar(prev.charAt(0))) continue;
    const n = Number(prev);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 0;
}

/** Resolved `max_sentences` for this turn: explicit request > resolved constraint > prefs. */
export function resolveMaxSentences(circuit, ctx, payloadText = '', stepWire = null) {
  const intent = circuit.get(attrFirst(stepWire, 'serves_intent'));
  const asked = Number(attrFirst(stepWire, 'arg.max_sentences', attrFirst(intent, 'arg.max_sentences', '0')))
    || (!readBoundPayload(circuit, stepWire) ? requestedCount(ctx?.text || '') : 0);
  if (asked > 0) return Math.min(asked, 12);
  const resolved = resolvedConstraints(circuit).get('max_sentences');
  if (resolved && resolved.mode !== 'disabled') {
    const n = Number(resolved.val);
    if (Number.isFinite(n) && n > 0) return Math.min(n, 12);
  }
  const prefs = ctx?.prefs || ctx?.catalog?.prefs || null;
  const fromPrefs = prefs?.getNumber ? prefs.getNumber('max_sentences', 4) : 4;
  const n = Number.isFinite(fromPrefs) && fromPrefs > 0 ? fromPrefs : 4;
  return Math.min(n, Math.max(1, splitSentencesClean(payloadText).length || n));
}

// =============================================================================
// Salience ranking (VSA centroid when the index exists, tf otherwise)
// =============================================================================

function contentTokens(text, stopWords) {
  return wordTokens(text).map((t) => t.t.toLowerCase())
    .filter((w) => w.length > 2 && !stopWords.has(w));
}

/**
 * Rank sentence indices by salience, descending, ties broken by source order (deterministic).
 * With a VSA index attached to the catalog the score is the cosine of the sentence vector to the
 * document centroid; without it the score is the tf-weighted share of content words. Both are
 * extractive — nothing is generated.
 */
export function rankSentenceIndices(sentences, { catalog = null, stopWords = STOP_WORDS } = {}) {
  const words = sentences.map((s) => contentTokens(s, stopWords));
  const freq = new Map();
  for (const list of words) {
    for (const w of list) freq.set(w, (freq.get(w) || 0) + 1);
  }
  const vsa = catalog?.vsa && !catalog.vsa.absent ? catalog.vsa : null;
  let centroid = null;
  if (vsa) {
    const all = sentences.flatMap((s) => wordTokens(s).map((t) => t.t.toLowerCase()));
    try { centroid = vsa.encodeTokens(all); } catch { centroid = null; }
  }
  const scored = sentences.map((sentence, i) => {
    let score = 0;
    if (centroid) {
      try {
        const v = vsa.encodeTokens(wordTokens(sentence).map((t) => t.t.toLowerCase()));
        score = v ? cosineInt8(v, centroid) : 0;
      } catch { score = 0; }
    } else {
      const list = words[i];
      const len = Math.max(1, wordTokens(sentence).length);
      for (const w of list) score += (freq.get(w) || 0) / len;
    }
    return { i, score };
  });
  scored.sort((a, b) => (b.score - a.score) || (a.i - b.i));
  return scored.map((s) => s.i);
}

/** Join realized lines: keep one sentence per line when the source was a list. */
function fillTextTemplate(template, slots) {
  return template.replace(/\{([\w.]+)\}/gu, (_, name) => {
    if (!Object.hasOwn(slots, name)) throw new Error(`Unknown text template slot ${name}`);
    return slots[name];
  });
}

function joinPreservingLayout(lines, layout) {
  const arr = lines.filter(Boolean);
  if (!arr.length) return '';
  const listed = arr.filter((l) => hasListMarker(l, layout)).length;
  return (listed > 0 ? arr : [arr.join(' ')]).join('\n');
}

export function summarizeText(text, layout, { maxSentences, stopWords, catalog } = {}) {
  const sentences = splitSentencesClean(text, layout);
  if (sentences.length <= 1) return { text, indices: [0], count: sentences.length };
  const ranked = rankSentenceIndices(sentences, { catalog, stopWords });
  const indices = ranked.slice(0, Math.max(1, Math.min(maxSentences, sentences.length))).sort((a, b) => a - b);
  return { text: joinPreservingLayout(indices.map((index) => sentences[index]), layout), indices, count: sentences.length };
}

export function outlineText(text, layout, { bullets }) {
  return splitSentencesClean(text, layout).map((sentence) => sentence.trim()).filter(Boolean)
    .map((item, i) => fillTextTemplate(bullets ? layout.bulletTemplate : layout.numberTemplate, {
      item: bullets ? stripListMarker(item, layout) : item, index: i + 1,
    }));
}

export function extractText(text, layout, type) {
  const lines = splitSentencesClean(text, layout).map((sentence) => sentence.trim())
    .filter((sentence) => sentence && extractMatches(sentence, type));
  return { lines, emptyText: lines.length ? undefined : fillTextTemplate(type.empty, { type: type.name }) };
}

// =============================================================================
// Circuit helpers
// =============================================================================

function retractFindings(circuit, wave, viaOp, predicate) {
  const stale = circuit.byType('solve.finding').filter(predicate).map((f) => f.id);
  if (stale.length) circuit.applyPatch({ retract: stale }, { viaOp, wave });
}

function findingWire(circuit, { kind, text, sourceShard, attr, val, sourceWire, entity = 'payload' }) {
  return circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind,
    entity,
    attr,
    val,
    text,
    source_shard: sourceShard,
    source_wire: sourceWire,
  }, {
    kind: 'atom',
    entity: 'atom',
    attr: 'atom',
    val: 'string',
    text: 'string',
    source_shard: 'string',
    source_wire: 'string',
  });
}

const isPriorArtifact = (kind) => ARTIFACT_KINDS.has(kind) || TEXT_TRACE_KINDS.has(kind);

function publishArtifact({ circuit, wave, viaOp, findings }) {
  retractFindings(circuit, wave, viaOp, (f) => isPriorArtifact(attrFirst(f, 'kind', '')));
  circuit.applyPatch({ add: findings }, { viaOp, wave });
}

// =============================================================================
// Ops
// =============================================================================

/**
 * `text.proofread` — the whole rule pipeline (spell -> grammar -> style) in one op.
 * Writes ONE `proofread_result` artifact plus one `proofread_edit` trace wire per applied rule
 * (attr=<rule id>), so every edit is justifiable by its data rule.
 */
export function opTextProofread({ circuit, ctx, wave, stepWire, textData = null }) {
  const data = textData ?? loadTextData();
  const payload = resolvePayload({ circuit, ctx, data, stepWire });
  if (!payload.text) return { summary: 'no payload to proofread' };
  const { text, edits } = proofreadText(payload.text, data);
  const findings = [findingWire(circuit, {
    kind: 'proofread_result',
    text,
    sourceShard: 'text.proofread',
    sourceWire: edits.length ? `rule:${edits.map((e) => e.rule).join('|')}` : undefined,
  })];
  for (const e of edits) {
    findings.push(findingWire(circuit, {
      kind: 'proofread_edit',
      text: `${e.rule} (x${e.count})`,
      sourceShard: 'text.proofread',
      attr: e.rule,
      val: String(e.count),
    }));
  }
  publishArtifact({ circuit, wave, viaOp: 'text.proofread', findings });
  return { summary: `proofread ${edits.length} rule(s): ${edits.map((e) => e.rule).join(', ') || 'none'}` };
}

/** One proofreading stage over the current payload (or the artifact the previous stage wrote). */
function proofreadStage({ circuit, ctx, wave, viaOp, stage, stepWire }) {
  const data = loadTextData();
  const prior = !stepWire && circuit.byType('solve.finding').find((f) => attrFirst(f, 'kind') === 'proofread_result');
  const payload = prior ? { text: attrFirst(prior, 'text', ''), source: 'artifact' }
    : resolvePayload({ circuit, ctx, data, stepWire });
  if (!payload.text) return { summary: `no payload for ${stage}` };
  const { text, edits } = proofreadText(payload.text, data, { stages: [stage] });
  const findings = [findingWire(circuit, {
    kind: 'proofread_result',
    text,
    sourceShard: `text.proofread.${stage}`,
    sourceWire: edits.length ? `rule:${edits.map((e) => e.rule).join('|')}` : undefined,
  })];
  for (const e of edits) {
    findings.push(findingWire(circuit, {
      kind: 'proofread_edit',
      text: `${e.rule} (x${e.count})`,
      sourceShard: `text.proofread.${stage}`,
      attr: e.rule,
      val: String(e.count),
    }));
  }
  publishArtifact({ circuit, wave, viaOp, findings });
  return { summary: `${stage}: ${edits.map((e) => e.rule).join(', ') || 'no change'}` };
}

/** `text.spell_check` — stage 1 (spacing, typos, pronoun i). */
export function opTextSpellCheck(args) {
  return proofreadStage({ ...args, viaOp: 'text.spell_check', stage: 'spell' });
}

/** `text.grammar_check` — stage 2 (article agreement, homophone/phrasal pairs). */
export function opTextGrammarCheck(args) {
  return proofreadStage({ ...args, viaOp: 'text.grammar_check', stage: 'grammar' });
}

/** `text.lm_rank_edits` — stage 3 (sentence capital, final period) + artifact ranking. */
export function opTextLmRankEdits(args) {
  return proofreadStage({ ...args, viaOp: 'text.lm_rank_edits', stage: 'style' });
}

/**
 * `text.summarize` — EXTRACTIVE: rank the payload sentences by salience (VSA centroid when the
 * index exists, tf otherwise), keep the top N in source order, preserve the source layout
 * (bullets stay bullets). N = explicit "in N sentences" request > resolved max_sentences > prefs.
 */
export function opTextSummarize({ circuit, ctx, wave, stepWire, args = {}, textData = null }) {
  const data = textData ?? loadTextData();
  const payload = resolvePayload({ circuit, ctx, data, stepWire });
  if (!payload.text) return { summary: 'no payload to summarize' };
  const maxSentences = Number(args.max_sentences) || resolveMaxSentences(circuit, ctx, payload.text, stepWire);
  const stopWords = args.stop_words === undefined ? (textData ? new Set() : undefined) : new Set(wordTokens(args.stop_words).map(({ t }) => t));
  const summary = summarizeText(payload.text, data.layout, { maxSentences, stopWords, catalog: ctx.catalog });
  if (summary.count <= 1) {
    const findings = [findingWire(circuit, {
      kind: 'summary_result',
      text: payload.text,
      sourceShard: 'text.summarize',
      attr: 'extractive',
      val: '1',
    })];
    publishArtifact({ circuit, wave, viaOp: 'text.summarize', findings });
    return { summary: 'payload is one sentence: returned verbatim' };
  }
  const findings = [findingWire(circuit, {
    kind: 'summary_result',
    text: summary.text,
    sourceShard: 'text.summarize',
    attr: 'extractive',
    val: summary.indices.map((i) => String(i + 1)).join(','),
  })];
  publishArtifact({ circuit, wave, viaOp: 'text.summarize', findings });
  return { summary: `kept ${summary.indices.length}/${summary.count} sentences (${payload.source})` };
}

/**
 * `text.rewrite` — template/pattern-driven register rewrite (knowledge/rules/plan/text-corrections.sop
 * `text.rewrite_pattern`). No free generation: only the declared pairs change.
 */
export function opTextRewrite({ circuit, ctx, wave, stepWire, args = {}, textData = null }) {
  const data = textData ?? loadTextData();
  const payload = resolvePayload({ circuit, ctx, data, stepWire });
  if (!payload.text) return { summary: 'no payload to rewrite' };
  const intent = stepWire ? circuit.get(attrFirst(stepWire, 'serves_intent'))
    : circuit.byType('turn.intent').find((w) => attrFirst(w, 'kind') === 'rewrite');
  const register = args.register || attrFirst(stepWire, 'arg.register', attrFirst(intent, 'arg.register', 'formal'));
  const { text, applied } = rewriteRegister(payload.text, data, register);
  const findings = [findingWire(circuit, {
    kind: 'rewrite_result',
    text,
    sourceShard: 'text.rewrite',
    attr: register,
    sourceWire: applied.length ? `pattern:${applied.map((a) => a.name).join('|')}` : undefined,
  })];
  for (const a of applied) {
    findings.push(findingWire(circuit, {
      kind: 'rewrite_change',
      text: `${a.name} (x${a.count})`,
      sourceShard: 'text.rewrite',
      attr: a.name,
      val: String(a.count),
    }));
  }
  publishArtifact({ circuit, wave, viaOp: 'text.rewrite', findings });
  return { summary: `rewrote ${register}: ${applied.map((a) => a.name).join(', ') || 'no pattern applied'}` };
}

function wantsBullets(circuit) {
  const resolved = resolvedConstraints(circuit).get('format');
  if (resolved && resolved.mode !== 'disabled') return String(resolved.val) === 'bullets';
  return circuit.byType('lex.cue')
    .some((w) => attrFirst(w, 'kind') === 'intent' && attrFirst(w, 'value') === 'instruct_list');
}

/** `text.outline` — structure the payload into numbered (or bulleted) lines, layout preserved. */
export function opTextOutline({ circuit, ctx, wave, stepWire, args = {}, textData = null }) {
  const data = textData ?? loadTextData();
  const payload = resolvePayload({ circuit, ctx, data, stepWire });
  if (!payload.text) return { summary: 'no payload to outline' };
  const bullets = args.format === undefined ? wantsBullets(circuit) : args.format === 'bullets';
  const items = outlineText(payload.text, data.layout, { bullets });
  if (!items.length) return { summary: 'no items to outline' };
  const findings = items.map((text, i) => findingWire(circuit, {
    kind: 'outline_result',
    text,
    sourceShard: 'text.outline',
    attr: bullets ? 'bullets' : 'numbered',
    val: String(i + 1),
  }));
  publishArtifact({ circuit, wave, viaOp: 'text.outline', findings });
  return { summary: `outlined ${items.length} item(s) as ${bullets ? 'bullets' : 'numbers'}` };
}

/**
 * `text.extract` — keep the payload sentences that carry evidence for the requested type
 * (dates / numbers / names / years / items) using only the data detectors.
 */
export function opTextExtract({ circuit, ctx, wave, stepWire, args = {}, textData = null }) {
  const data = textData ?? loadTextData();
  const payload = resolvePayload({ circuit, ctx, data, stepWire });
  if (!payload.text) return { summary: 'no payload to extract from' };
  const intent = stepWire ? circuit.get(attrFirst(stepWire, 'serves_intent'))
    : circuit.byType('turn.intent').find((w) => attrFirst(w, 'kind') === 'extract');
  const wanted = args.extract || attrFirst(stepWire, 'arg.extract', attrFirst(intent, 'arg.extract', data.defaultExtraction));
  const type = data.extractTypes.find((t) => t.name === wanted)
    || data.extractTypes.find((t) => t.name === data.defaultExtraction);
  const { lines: matches, emptyText } = extractText(payload.text, data.layout, type);
  if (!matches.length) {
    const finding = findingWire(circuit, {
      kind: EMPTY_EXTRACTION_KIND,
      text: emptyText,
      sourceShard: 'text.extract',
      attr: type.name,
      val: '0',
    });
    publishArtifact({ circuit, wave, viaOp: 'text.extract', findings: [finding] });
    return { summary: `no ${type.name} found in the payload` };
  }
  const findings = matches.map((s, i) => findingWire(circuit, {
    kind: 'extracted_item',
    text: s,
    sourceShard: 'text.extract',
    attr: type.name,
    val: String(i + 1),
  }));
  publishArtifact({ circuit, wave, viaOp: 'text.extract', findings });
  return { summary: `extracted ${matches.length} ${type.name}` };
}

/** `text.extract_items` — alias of `text.extract` (the name knowledge/rules/plan/refinement.sop uses). */
export function opTextExtractItems(args) {
  return opTextExtract(args);
}
