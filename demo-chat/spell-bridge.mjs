import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSpellChecker, listStrategies } from '../../symbolic-spell/src/index.mjs';

const DEFAULT_WORLDS_DIR = fileURLToPath(new URL('../worlds', import.meta.url));

/**
 * Bridge wrapping `symbolic-spell` as Stage 1 input sanitizer before `soplang-nlu` and `sop-to-action`.
 * Never leaks raw typos downstream: `cleanText` is the sole text passed to NLU & synthesis.
 */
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

    const res = await checker.check(raw, { topK: 2 });
    return {
      rawText: raw,
      cleanText: res.cleanText,
      changed: Boolean(res.changed && res.cleanText !== raw),
      strategy: res.strategy || currentStrategy,
      confidence: res.confidence ?? 1,
      ambiguous: Boolean(res.ambiguous),
      corrections: Array.isArray(res.corrections) ? res.corrections : [],
      tokens: Array.isArray(res.tokens) ? res.tokens : [],
      alternatives: Array.isArray(res.alternatives) ? res.alternatives : [{ cleanText: res.cleanText, confidence: res.confidence ?? 1 }],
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
