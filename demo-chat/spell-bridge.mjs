import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSpellChecker, listStrategies } from '../../symbolic-spell/src/index.mjs';

const DEFAULT_WORLDS_DIR = fileURLToPath(new URL('../worlds', import.meta.url));

/**
 * Bridge wrapping `symbolic-spell` as Stage 1 input sanitizer before `soplang-nlu` and `sop-to-action`.
 * Never leaks raw typos downstream: `cleanText` is the sole text passed to NLU & synthesis.
 */
const UNIT_ABBREV_RE = /(\b\d+(?:[.,]\d+)?)\s+(km|cm|mm|kg|mg|ml|lb|lbs|oz|ft)\b/gi;
const HOE_HOW_RE = /\b(Hoe)\s+(much|many|old|far|long|big|fast|tall|often|is|are|do|does|did|can|could|would)\b/gi;

function preNormalizeShiftAndTypos(raw) {
  let out = raw.replace(HOE_HOW_RE, (m, h, next) => `${h[0] === 'H' ? 'How' : 'how'} ${next}`);
  out = out.replace(/\b([A-Z])([A-Z])([a-z]{1,})\b/g, (_, a, b, rest) => `${a}${b.toLowerCase()}${rest}`);
  return out;
}

function extractUnicodeProperTokens(str) {
  const out = [];
  for (const tok of str.split(/\s+/)) {
    const clean = tok.replace(/^[,.;:!?()"']+|[,.;:!?()"']+$/g, '');
    if (clean && /[^\x00-\x7F]/.test(clean) && clean[0] !== clean[0].toLowerCase()) {
      out.push(clean);
    }
  }
  return out;
}

function shieldSessionNames(text, names) {
  const escapes = [...new Set(names)].map((name) => name.trim()).filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+').replace(/['’]/g, "['’]"));
  const spans = [];
  const namesPattern = escapes.length
    ? new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(?:${escapes.join('|')})(?![\\p{L}\\p{M}\\p{N}_])`, 'giu')
    : null;
  let offset = 0;
  let markerIndex = 0;
  // The spell tokenizer shields identifiers. Undo the markers in every reported variant.
  const masked = namesPattern ? text.replace(namesPattern, (name, start) => {
    let marker;
    do { marker = `session_name_${markerIndex++}_`; } while (text.includes(marker));
    const maskedStart = start + offset;
    spans.push({ name, marker, start, maskedStart });
    offset += marker.length - name.length;
    return marker;
  }) : text;
  const restore = (value) => spans.reduce((str, { marker, name }) => str?.replaceAll(marker, name), value);
  const originalOffset = (position) => {
    if (position == null) return position;
    let delta = 0;
    for (const { name, marker, start, maskedStart } of spans) {
      if (position < maskedStart) break;
      if (position < maskedStart + marker.length) return start;
      delta += marker.length - name.length;
    }
    return position - delta;
  };
  return { masked, restore, originalOffset };
}

export async function createSpellBridge({
  strategy = 'hybrid',
  overlayPaths = existsSync(DEFAULT_WORLDS_DIR) ? [DEFAULT_WORLDS_DIR] : [],
} = {}) {
  let currentStrategy = strategy;
  let checker = strategy === 'off' ? null : await createSpellChecker({ strategy, overlayPaths });

  async function setStrategy(nextStrategy) {
    if (nextStrategy !== 'off' && !listStrategies().includes(nextStrategy)) {
      throw new Error(`Unknown spell strategy "${nextStrategy}". Available: off, ${listStrategies().join(', ')}`);
    }
    if (checker) {
      await checker.close();
      checker = null;
    }
    currentStrategy = nextStrategy;
    if (nextStrategy !== 'off') {
      checker = await createSpellChecker({ strategy: nextStrategy, overlayPaths });
    }
    return currentStrategy;
  }

  async function check(rawText, { names = [] } = {}) {
    const raw = String(rawText ?? '');
    if (!checker || currentStrategy === 'off') {
      return {
        rawText: raw,
        cleanText: raw,
        changed: false,
        strategy: 'off',
        confidence: 1,
        ambiguous: false,
        corrections: [],
        alternatives: [{ cleanText: raw, confidence: 1 }],
        ms: 0,
      };
    }

    const rawTrimmed = raw.trim();
    // Preserve 3+ repeated identical-letter tokens (e.g. "ggg", "zzz") from being rewritten into unrelated words like "go"
    if (/^[a-zA-Z]{3,}$/.test(rawTrimmed) && /^(.)\1{2,}$/i.test(rawTrimmed)) {
      return {
        rawText: raw,
        cleanText: raw,
        changed: false,
        strategy: currentStrategy,
        confidence: 1,
        ambiguous: false,
        corrections: [],
        tokens: [],
        alternatives: [{ cleanText: raw, confidence: 1 }],
        ms: 0,
      };
    }
    // Do not spell-correct letter-counting queries like "How many r's are in strawberry?" where single letters are deliberate
    if (/\bhow many\b/i.test(rawTrimmed) && /\b(?:['"]?[a-z]['"]?s?|letters?)\b/i.test(rawTrimmed)) {
      return {
        rawText: raw,
        cleanText: raw,
        changed: false,
        strategy: currentStrategy,
        confidence: 1,
        ambiguous: false,
        corrections: [],
        tokens: [],
        alternatives: [{ cleanText: raw, confidence: 1 }],
        ms: 0,
      };
    }
    const { masked, restore, originalOffset } = shieldSessionNames(raw, names);
    const preClean = preNormalizeShiftAndTypos(masked);
    const protectedUnicode = extractUnicodeProperTokens(preClean);
    const res = await checker.check(preClean, { topK: 2 });
    // Restore exact unit abbreviations after numbers (e.g. "100 km") and Unicode proper names ("Sînică", "Brâncuși")
    let cleanText = restore(res.cleanText);
    for (const uName of protectedUnicode) {
      if (!cleanText.includes(uName)) {
        const plainAscii = uName.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
        const words = restore(preClean).split(/\s+/);
        const idx = words.findIndex((w) => w.includes(uName));
        const outWords = cleanText.split(/\s+/);
        if (idx !== -1 && idx < outWords.length) {
          outWords[idx] = words[idx];
          cleanText = outWords.join(' ');
        } else if (plainAscii && cleanText.toLowerCase().includes(plainAscii.toLowerCase())) {
          cleanText = cleanText.replace(new RegExp(plainAscii, 'i'), uName);
        }
      }
    }
    const rawUnits = [];
    preClean.replace(UNIT_ABBREV_RE, (m, num, u) => { rawUnits.push({ num, u }); return m; });
    if (rawUnits.length) {
      let ui = 0;
      cleanText = cleanText.replace(/(\b\d+(?:[.,]\d+)?)\s+([a-zA-Z]{2,4})\b/g, (m, num, u) => {
        const match = rawUnits[ui];
        if (match && match.num === num) { ui += 1; return `${num} ${match.u}`; }
        return m;
      });
    }
    const corrections = Array.isArray(res.corrections)
      ? res.corrections.filter((c) => !rawUnits.some((ru) => ru.u.toLowerCase() === String(c.original || '').toLowerCase()))
        .map((c) => ({
          ...c, original: restore(c.original), replacement: restore(c.replacement),
          start: originalOffset(c.start), end: originalOffset(c.end),
          ...(c.candidates && { candidates: c.candidates.map(restore) }),
        }))
      : [];
    const changed = Boolean(cleanText !== raw);
    return {
      rawText: raw,
      cleanText,
      changed,
      strategy: res.strategy || currentStrategy,
      confidence: res.confidence ?? 1,
      ambiguous: Boolean(res.ambiguous),
      corrections,
      tokens: Array.isArray(res.tokens) ? res.tokens.map((token) => ({
        ...token, text: restore(token.text), rawText: restore(token.rawText),
        rawStart: originalOffset(token.rawStart), rawEnd: originalOffset(token.rawEnd),
      })) : [],
      alternatives: Array.isArray(res.alternatives)
        ? res.alternatives.map((alt) => ({ ...alt, cleanText: restore(alt.cleanText) }))
        : [{ cleanText, confidence: res.confidence ?? 1 }],
      ms: res.elapsedMs ?? 0,
    };
  }

  function formatReport(res) {
    if (!res || !res.changed) return [];
    const lines = [
      `[SpellCheck | ${res.strategy}] Raw  : ${res.rawText}`,
      `[SpellCheck | ${res.strategy}] Clean: ${res.cleanText}`,
    ];
    let fixSummary = [];
    if (res.corrections.length) {
      fixSummary = res.corrections.map((c) => `"${c.original}" -> "${c.replacement}" (${c.op || 'edit'})`);
    } else if (res.tokens?.length) {
      fixSummary = res.tokens
        .filter((t) => t.op && !['keep', 'punct', 'pass_through'].includes(t.op))
        .map((t) => `"${t.rawText}" -> "${t.text}" (${t.op})`);
    }
    const confPct = `${(Number(res.confidence || 0) * 100).toFixed(2)}%`;
    lines.push(
      `[SpellCheck | fixes ] ${fixSummary.length ? fixSummary.join(', ') : 'spacing/normalisation'} [conf=${confPct} | ${res.ms.toFixed(1)} ms]`,
    );
    if (res.ambiguous && res.alternatives.length > 1) {
      lines.push(`[SpellCheck | alt #2] ${res.alternatives[1].cleanText}`);
    }
    return lines;
  }

  async function close() {
    if (checker) {
      await checker.close();
      checker = null;
    }
  }

  return {
    getStrategy: () => currentStrategy,
    availableStrategies: () => ['off', ...listStrategies()],
    setStrategy,
    check,
    formatReport,
    close,
  };
}
