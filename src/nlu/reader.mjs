import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TRF_PYTHON = '/home/salboaie/models/sop-nlu-trf/python-trf-one';
const TRF_MODEL = '/home/salboaie/models/sop-nlu-trf/venv/lib/python3.12/site-packages/en_core_web_trf/en_core_web_trf-3.8.0';

/**
 * Adapter around soplang-nlu (`spacy` default at 86.8% Official GOAL, or `hmm-rules` fallback).
 * Also exposes `validateSyntax` for round-trip checks of generated bot replies.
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
      const res = await reader.propose(text);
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
    validateSyntax(text, sop) {
      return nluPkg.validateSyntax(text, sop);
    },
    async close() {
      await reader.close();
    },
  };
}
