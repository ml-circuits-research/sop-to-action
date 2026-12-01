# Eval last run

Run: 2026-12-01T15:46:34.118Z | seed 101 | nlu: spacy | strategies: decision-table | cases: smoke

## Results — nlu: spacy

| Case | decision-table |
| --- | --- |
| smoke | auto 2/2 · nat* 7.6 (f6.8 · c8.5 · weird 0/4) · nat 5 · corr 7 |

Per-strategy averages (nlu: spacy):

- decision-table: naturalness 5 · correctness 7 (1/1 judged) · nat* 7.6 (flu 6.8 · coh 8.5 · rep 0% · weird 0/4)

## Legend

- `auto x/y` — exact single-word answer checks passed out of total (automatic, no LLM).
- `nat* N (f.. c.. weird w/t)` — no-LLM naturalness proxy 0-10 for the case: `f` = mean sentence fluency (LM perplexity + hygiene), `c` = mean coherence (VSA relatedness to the turn context), `weird w/t` = replies flagged WEIRD out of assistant turns.
- `nat` — naturalness 1-10 (LLM judge): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- `corr` — correctness 1-10 (LLM judge): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.
- `—` — not judged yet.
