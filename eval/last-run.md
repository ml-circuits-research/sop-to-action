# Eval last run

Run: 2026-12-01T09:19:02.001Z | seed 101 | nlu: spacy | strategies: decision-table, beam-kernel, horn-regression, guided-synthesis, episodic-qud | cases: smoke

## Results — nlu: spacy

| Case | decision-table | beam-kernel | horn-regression | guided-synthesis | episodic-qud |
| --- | --- | --- | --- | --- | --- |
| smoke | auto 2/2 · nat — · corr — | auto 2/2 · nat — · corr — | auto 1/2 · nat — · corr — | auto 2/2 · nat — · corr — | auto 2/2 · nat — · corr — |

Per-strategy averages (nlu: spacy):

- decision-table: naturalness — · correctness — (0/1 judged)
- beam-kernel: naturalness — · correctness — (0/1 judged)
- horn-regression: naturalness — · correctness — (0/1 judged)
- guided-synthesis: naturalness — · correctness — (0/1 judged)
- episodic-qud: naturalness — · correctness — (0/1 judged)

## Legend

- `auto x/y` — exact single-word answer checks passed out of total (automatic, no LLM).
- `nat` — naturalness 1-10 (LLM judge): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- `corr` — correctness 1-10 (LLM judge): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.
- `—` — not judged yet.
