# Eval last run

Run: 2026-12-01T10:01:40.840Z | seed 101 | nlu: spacy | strategies: decision-table, guided-synthesis | cases: smoke

## Results — nlu: spacy

| Case | decision-table | guided-synthesis |
| --- | --- | --- |
| smoke | auto 2/2 · nat — · corr — | auto 2/2 · nat — · corr — |

Per-strategy averages (nlu: spacy):

- decision-table: naturalness — · correctness — (0/1 judged)
- guided-synthesis: naturalness — · correctness — (0/1 judged)

## Legend

- `auto x/y` — exact single-word answer checks passed out of total (automatic, no LLM).
- `nat` — naturalness 1-10 (LLM judge): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- `corr` — correctness 1-10 (LLM judge): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.
- `—` — not judged yet.
