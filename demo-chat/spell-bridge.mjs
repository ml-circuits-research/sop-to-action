import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSpellChecker, listStrategies } from '../../symbolic-spell/src/index.mjs';

const DEFAULT_WORLDS_DIR = fileURLToPath(new URL('../worlds', import.meta.url));

/**
 * Bridge wrapping `symbolic-spell` as Stage 1 input sanitizer before `soplang-nlu` and `sop-to-action`.
 * Never leaks raw typos downstream: `cleanText` is the sole text passed to NLU & synthesis.
 */
const UNIT_ABBREV_RE = /(\b\d+(?:[.,]\d+)?)\s+(km|cm|mm|kg|mg|ml|lb|lbs|oz|ft)\b/gi;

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

  async function check(rawText) {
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
    const res = await checker.check(raw, { topK: 2 });
    // Restore exact unit abbreviations after numbers (e.g. "100 km") if spellchecker short-word heuristic altered them
    let cleanText = res.cleanText;
    const rawUnits = [];
    raw.replace(UNIT_ABBREV_RE, (m, num, u) => { rawUnits.push({ num, u }); return m; });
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
      tokens: Array.isArray(res.tokens) ? res.tokens : [],
      alternatives: Array.isArray(res.alternatives) ? res.alternatives : [{ cleanText, confidence: res.confidence ?? 1 }],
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
