# Judge provenance — `eval/judge/scores.json` (v2, complete-transcript evidence)

- **Judge:** `deepseek` · model `deepseek-v4-1-flash-1017`
- **Judged at:** 2026-12-01 (second pass), applied to `eval/last-run.json` runAt `2026-12-01T21:52:19.393Z`, seed 101, nlu spacy
- **Scope:** every `case × strategy` slot of that run — 15 cases × 5 strategies = 75 slots
- **Evidence (the change from v1):** the COMPLETE turn-by-turn transcripts in
  `eval/judge/tasks/<case>.<strategy>.md` (regenerated with the run), plus
  `eval/cases/<case>/chat.md` + `expected.md` for intended scripts and style
  preferences stated mid-chat. The v1 pass (same day) had only the final answers
  from `response.md` + the nat* proxies; it was honest about the thin evidence and
  is superseded by this pass. No v1 note was trusted without re-checking its cited
  turn against the task file.
- **Per-slot artifacts:** `eval/judge/scores-v2/<case>.json` (15 fragments) +
  `eval/judge/scores-v2/AGGREGATE.md` — per-strategy driver bullets with turn
  citations, convergence table, strict-checker disagreement section, honesty notes.
  `scores.json` is the merged machine contract; the aggregate reasoning lives in
  AGGREGATE.md.

## v2 results (averages, sum/15)

| strategy | naturalness | correctness |
| --- | --- | --- |
| guided-synthesis | **4.13** | 4.00 |
| decision-table | 4.00 | **4.33** |
| episodic-qud | 4.00 | 4.00 |
| beam-kernel | 3.67 | 4.00 |
| horn-regression | 3.60 | 3.87 |

Spread is small (≤0.53) because post-Phase-B all five strategies share the reply path:
most damage is common, not strategy-specific.

## Three findings that matter more than the scores

1. **The strict auto checker is anti-correlated with quality on `myth-busting`:**
   all five slots pass 3/3 while turns 5–13 correct zero myths. A 100% checker score
   there is not evidence of success — the case's checks need redesign (ask about the
   corrected myth, not about unrelated facts).
2. **Convergence:** only 12/75 slots are exact duplicates, but guided-synthesis and
   episodic-qud share a transcript on 9/15 cases — episodic-qud adds little
   independent evidence; strategy identity predicts little of the variance now.
3. **Honest floor:** no slot falls below 2 on correctness — failures are abstentions
   and glosses, not inventions.

## Calibration after applying v2 (Spearman rho, natAuto vs judge naturalness)

decision-table 0.61 (moderate) · horn-regression 0.60 (moderate) · beam-kernel 0.36 ·
guided-synthesis 0.32 · episodic-qud 0.31 (weak) · pooled 75 pairs 0.41 (weak).
With full-transcript judging the no-LLM proxy shows real ranking signal (v1 thin
evidence gave a spurious 0.10). Next proxy improvements target what the judge
actually penalizes: realization-template monotony, run-on refusal phrasing, gloss
insertions — and per-strategy rho remains uneven, so the proxy should keep reporting
per-strategy, not just pooled.
