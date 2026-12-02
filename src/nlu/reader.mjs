import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrFirst, parseSop } from '../core/sop.mjs';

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

export function compileInputReplacements(sop) {
  const schema = fileURLToPath(new URL('../../schemas/w.s2a.nlu-input.schema.sop', import.meta.url));
  const validator = new SchemaValidator([schema]);
  const wires = parseSop(sop);
  const checked = validator.validate(wires, { strictUnknownTypes: true });
  if (!checked.ok) throw new Error(`Invalid NLU input normalization rules: ${JSON.stringify(checked.violations)}`);
  return wires.map((wire) => ({
    id: wire.id,
    pattern: new RegExp(attrFirst(wire, 'pattern'), attrFirst(wire, 'flags')),
    replacement: attrFirst(wire, 'replacement'),
  }));
}

let inputReplacements;

export function normalizeReaderInput(text) {
  inputReplacements ??= compileInputReplacements(readFileSync(
    new URL('../../knowledge/rules/nlu/input-normalization.sop', import.meta.url), 'utf8',
  ));
  let normalizedText = String(text ?? '');
  const normalizationRuleIds = [];
  for (const { id, pattern, replacement } of inputReplacements) {
    const next = normalizedText.replace(pattern, replacement);
    if (next !== normalizedText) normalizationRuleIds.push(id);
    normalizedText = next;
  }
  return { normalizedText, normalizationRuleIds };
}

/** Candidate indices refer to the reader's public array before adapter filtering. */
export function syntaxProposalResult(proposal, { text, engine, ms, ...input }) {
  const candidates = [];
  const malformedCandidateIndices = [];
  const offered = proposal?.candidates;
  if (Array.isArray(offered)) {
    for (let candidateIndex = 0; candidateIndex < offered.length; candidateIndex++) {
      const candidate = offered[candidateIndex];
      if (typeof candidate?.sop !== 'string' || !candidate.sop.trim() || candidate.check?.valid === false) {
        malformedCandidateIndices.push(candidateIndex);
        continue;
      }
      candidates.push({ ...candidate, candidateIndex });
    }
  }
  const analysisDiagnostics = proposal?.analysisDiagnostics;
  const reportedStatus = proposal?.status ?? analysisDiagnostics?.status;
  let error = proposal?.error ?? analysisDiagnostics?.error ?? null;
  let status;
  if (reportedStatus === 'unavailable' || proposal?.available === false) status = 'unavailable';
  else if (reportedStatus === 'error') status = 'error';
  else if (candidates.length) status = 'ok';
  else if (malformedCandidateIndices.length || proposal?.rejected?.length) {
    status = 'error';
    error ??= 'The reader returned invalid syntax candidates.';
  } else if (reportedStatus === 'no-match' || reportedStatus === 'no-graph'
      || error === 'The strategy returned no circuit.' || (Array.isArray(offered) && !error)) {
    status = 'no-match';
  } else {
    status = 'error';
    error ??= 'The reader returned a malformed syntax proposal.';
  }
  const sop = status === 'ok' ? candidates[0].sop : null;
  return {
    engine: proposal?.engine ?? engine,
    text,
    ...input,
    sop,
    valid: Boolean(sop),
    error,
    ms,
    status,
    candidates,
    malformedCandidateIndices,
    ...(proposal?.rejected === undefined ? {} : { rejected: proposal.rejected }),
    ...(analysisDiagnostics === undefined ? {} : { analysisDiagnostics }),
  };
}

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
      const input = normalizeReaderInput(text);
      let proposal;
      try {
        proposal = await reader.propose(input.normalizedText);
      } catch (error) {
        proposal = {
          status: error?.status === 'unavailable' ? 'unavailable' : 'error',
          error: error instanceof Error ? error.message : String(error),
        };
      }
      return syntaxProposalResult(proposal, { text, ...input, engine: actualName, ms: performance.now() - t0 });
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
