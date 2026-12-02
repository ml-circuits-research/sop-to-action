import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TRF_PYTHON = '/home/salboaie/models/sop-nlu-trf/python-trf-one';
const TRF_MODEL = '/home/salboaie/models/sop-nlu-trf/venv/lib/python3.12/site-packages/en_core_web_trf/en_core_web_trf-3.8.0';

const ABBREVS = new Set(['dr.', 'mr.', 'ms.', 'mrs.', 'prof.', 'st.', 'jr.', 'sr.', 'inc.', 'vs.', 'u.s.', 'e.g.', 'i.e.', 'etc.']);

function isDigitChar(ch) {
  const c = ch ? ch.charCodeAt(0) : 0;
  return c >= 48 && c <= 57;
}

export function nameParts(phrase) {
  const parts = phrase.split(/\s+/);
  return parts.every((part) => /^\p{L}[\p{L}\p{M}'’-]*$/u.test(part)) ? parts : [];
}

export function maskQuotedSelfReferences(text) {
  // Retain quoted name values and keep offsets stable across sentence boundaries.
  return text.replace(
    /"[^"]*"|“[^”]*”|‘(?:[^’]|(?<=\p{L})’(?=\p{L}))*’|(?<![\p{L}\p{N}])'(?:[^']|(?<=\p{L})'(?=\p{L}))*'(?![\p{L}\p{N}])/gu,
    (quote) => /(?<![\p{L}\p{N}])(?:i|my)(?![\p{L}\p{N}])/iu.test(quote)
      ? ' '.repeat(quote.length) : quote,
  );
}

/**
 * Pure character-loop multi-sentence splitter (zero regexes) preserving decimals (1.10)
 * and common abbreviations (Dr., Mr., U.S., Inc.) for dynamic paragraph/discourse parsing.
 */
export function splitSentencesClean(text, {
  abbreviations = ABBREVS, sentenceBreaks = '.!?;', decimalBreak = '.', unspacedBreaks = ';',
} = {}) {
  const s = String(text ?? '').trim();
  if (!s) return [];
  const out = [];
  let start = 0;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\n') {
      const piece = s.slice(start, i).trim();
      if (piece) out.push(piece);
      start = i + 1;
      continue;
    }
    if (sentenceBreaks.includes(ch)) {
      if (ch === decimalBreak && isDigitChar(s[i - 1]) && isDigitChar(s[i + 1])) continue;
      if (abbreviations.size) {
        let j = i - 1;
        while (j >= start && s[j] !== ' ' && s[j] !== '\t') j--;
        const lastWord = s.slice(j + 1, i + 1).toLowerCase();
        if (abbreviations.has(lastWord)) continue;
      }
      const nextCh = s[i + 1];
      if (!nextCh || nextCh === ' ' || nextCh === '\n' || nextCh === '\t' || unspacedBreaks.includes(ch)) {
        const piece = s.slice(start, i + 1).trim();
        if (piece) out.push(piece);
        start = i + 1;
      }
    }
  }
  const tail = s.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

export const NLU_STRATEGIES = Object.freeze(['spacy', 'rvss', 'brainvss', 'hmm-rules']);

/**
 * Adapter for the configured soplang-nlu reader strategy.
 * Also exposes `parseDiscourse` for multi-sentence reading comprehension and `validateSyntax` for round-trip checks.
 */
export async function createNluReader({ strategy = 'spacy' } = {}) {
  const nluPkg = await import(fileURLToPath(new URL('../../../soplang-nlu/lib/index.mjs', import.meta.url)));

  let chosenStrategy;
  let actualName = strategy;

  if (strategy === 'spacy') {
    if (!process.env.SOP_NLU_SYNTAX_PYTHON && existsSync(TRF_PYTHON)) {
      process.env.SOP_NLU_SYNTAX_PYTHON = TRF_PYTHON;
    }
    if (!process.env.SOP_NLU_SYNTAX_MODEL && existsSync(TRF_MODEL)) {
      process.env.SOP_NLU_SYNTAX_MODEL = TRF_MODEL;
    }
    const mod = await import(fileURLToPath(new URL('../../../soplang-nlu/strategies/spacy/index.mjs', import.meta.url)));
    chosenStrategy = mod.spacy;
  } else if (strategy === 'rvss') {
    const mod = await import(fileURLToPath(new URL('../../../soplang-nlu/strategies/rvss/index.mjs', import.meta.url)));
    chosenStrategy = mod.rvss;
  } else if (strategy === 'brainvss') {
    const mod = await import(fileURLToPath(new URL('../../../soplang-nlu/strategies/brainvss/index.mjs', import.meta.url)));
    chosenStrategy = mod.brainvss;
  } else {
    const mod = await import(fileURLToPath(new URL('../../../soplang-nlu/strategies/hmm-rules/index.mjs', import.meta.url)));
    chosenStrategy = mod.hmmRules;
    actualName = 'hmm-rules';
  }

  const reader = await nluPkg.createReader({ strategy: chosenStrategy });

  return {
    name: actualName,
    async parse(text) {
      const t0 = performance.now();
      // spaCy can detach the subject from the curly first-person contraction in a subclause.
      // Preserve apostrophes in names such as O’Connell and keep the submitted text in the result.
      const input = String(text ?? '').replace(/(?<![\p{L}\p{N}])(i)’(m)(?![\p{L}\p{N}])/giu, "$1'$2");
      const res = await reader.propose(input);
      const ms = performance.now() - t0;
      const sop = res.candidates?.[0]?.sop || null;
      return {
        engine: res.engine || actualName,
        text,
        sop,
        valid: Boolean(sop),
        error: res.error || null,
        ms,
      };
    },
    async parseDiscourse(text, firstParse = null) {
      const sents = splitSentencesClean(text);
      if (sents.length <= 1) {
        const single = firstParse || await this.parse(text);
        return {
          sentences: [{ text: sents[0] || String(text ?? '').trim(), ...single }],
          ms: single.ms,
        };
      }
      const t0 = performance.now();
      const parsed = [];
      for (const sText of sents) {
        const res = await this.parse(sText);
        parsed.push({ text: sText, ...res });
      }
      return { sentences: parsed, ms: performance.now() - t0 };
    },
    validateSyntax(text, sop) {
      return nluPkg.validateSyntax(text, sop);
    },
    async close() {
      await reader.close();
    },
  };
}
