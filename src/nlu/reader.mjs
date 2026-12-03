import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrFirst, parseSop } from '../core/sop.mjs';
import { sourceEnvelopeProjection } from './source-envelope.mjs';
import { pinModelDirectory } from './model-provenance.mjs';

const ABBREVS = new Set(['dr.', 'mr.', 'ms.', 'mrs.', 'prof.', 'st.', 'jr.', 'sr.', 'inc.', 'vs.', 'u.s.', 'e.g.', 'i.e.', 'etc.']);

function isDigitChar(ch) {
  const c = ch ? ch.charCodeAt(0) : 0;
  return c >= 48 && c <= 57;
}

/**
 * Pure character-loop multi-sentence splitter (zero regexes) preserving decimals (1.10)
 * and common abbreviations (Dr., Mr., U.S., Inc.) for dynamic paragraph/discourse parsing.
 */
export function splitSentencesClean(text, {
  abbreviations = ABBREVS, sentenceBreaks = '.!?;', decimalBreak = '.', unspacedBreaks = ';', closingCharacters = '',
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
      let end = i + 1;
      while (end < s.length && closingCharacters.includes(s[end])) end++;
      const nextCh = s[end];
      if (end > i + 1) {
        // A lowercase attribution or continuation stays with the quotation.
        let nextWord = end;
        while (s[nextWord] === ' ' || s[nextWord] === '\t') nextWord++;
        if (s[nextWord] && s[nextWord] !== s[nextWord].toUpperCase()) continue;
      }
      if (!nextCh || nextCh === ' ' || nextCh === '\n' || nextCh === '\t' || unspacedBreaks.includes(ch)) {
        const piece = s.slice(start, end).trim();
        if (piece) out.push(piece);
        start = end;
        i = end - 1;
      }
    }
  }
  const tail = s.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

export const NLU_STRATEGIES = Object.freeze(['spacy', 'rvss', 'brainvss', 'hmm-rules']);

export function compileInputReplacements(sop) {
  const schema = fileURLToPath(new URL('../../knowledge/schema/syntax/normalization.sop', import.meta.url));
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
    new URL('../../knowledge/stages/admission/normalization.sop', import.meta.url), 'utf8',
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
export async function createNluReader({ strategy = 'brainvss' } = {}) {
  if (!NLU_STRATEGIES.includes(strategy)) throw new Error('Unknown NLU strategy: ' + strategy);
  const nluPkg = await import(fileURLToPath(new URL('../../../soplang-nlu/lib/index.mjs', import.meta.url)));

  let chosenStrategy;
  let readerModel;
  let actualName = strategy;

  if (strategy === 'spacy') {
    const mod = await import(fileURLToPath(new URL('../../../soplang-nlu/strategies/spacy/index.mjs', import.meta.url)));
    chosenStrategy = mod.spacy;
  } else if (strategy === 'rvss') {
    const mod = await import(fileURLToPath(new URL('../../../soplang-nlu/strategies/rvss/index.mjs', import.meta.url)));
    chosenStrategy = mod.rvss;
  } else if (strategy === 'brainvss') {
    const mod = await import(fileURLToPath(new URL('../../../soplang-nlu/strategies/brainvss/index.mjs', import.meta.url)));
    const model = pinModelDirectory(process.env.SOP_NLU_BRAINVSS_MODEL ?? mod.installedModel);
    readerModel = model.identity;
    chosenStrategy = {
      ...mod.brainvss,
      open: (options) => mod.brainvss.open({ ...options, modelPath: model.path }),
    };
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
      const { status: envelopeStatus, admission } = sourceEnvelopeProjection(text);
      if (envelopeStatus === 'quarantined') {
        return syntaxProposalResult({ status: 'no-match', candidates: [] }, { text, engine: actualName, ...(readerModel && { readerModel }), ms: performance.now() - t0 });
      }
      const directive = admission ? String(text).slice(0, admission.directiveEnd) : text;
      const input = normalizeReaderInput(directive);
      let proposal;
      try {
        proposal = await reader.propose(input.normalizedText);
      } catch (error) {
        proposal = {
          status: error?.status === 'unavailable' ? 'unavailable' : 'error',
          error: error instanceof Error ? error.message : String(error),
        };
      }
      return syntaxProposalResult(proposal, { text, ...input, ...(admission && { admission }), ...(readerModel && { readerModel }), engine: actualName, ms: performance.now() - t0 });
    },
    async parseDiscourse(text, firstParse = null) {
      if (sourceEnvelopeProjection(text).status !== 'ordinary') {
        const single = await this.parse(text);
        return { sentences: [single], ms: single.ms };
      }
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
      const { admission } = sourceEnvelopeProjection(text);
      const directive = admission
        ? normalizeReaderInput(String(text).slice(0, admission.directiveEnd)).normalizedText
        : text;
      return nluPkg.validateSyntax(directive, sop);
    },
    async close() {
      await reader.close();
    },
  };
}
