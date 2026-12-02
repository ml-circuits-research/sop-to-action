# Judge provenance — `eval/judge/scores.json` (v3, the canonical 18×6 run)

- **Judge:** `deepseek` · model `deepseek-v4-1-flash-1017`
- **Judged at:** 2026-12-02, applied to `eval/last-run.json` runAt `2026-12-02T03:07:29.009Z`,
  seed 101, nlu spacy — the canonical 18-case × 6-strategy post-M7 run (15 original cases
  + story-request, introspection, nero-era; five members + ensemble)
- **Scope:** 108 slots (18 × 6), each judged independently from the COMPLETE transcript in
  `eval/judge/tasks/<case>.<strategy>.md` plus per-case chat.md/expected.md
- **Per-slot artifacts:** `eval/judge/scores-v3/<case>.json` (18 fragments) +
  `eval/judge/scores-v3/AGGREGATE.md` (per-strategy drivers, convergence table, checker
  disagreements, proxy calibration). `scores.json` is the merged machine contract.
  v1 (thin-evidence) and v2 (15×5) remain in git history.

## v3 results (averages, sum/18)

| strategy | naturalness | correctness | auto |
| --- | --- | --- | --- |
| ensemble | **3.72** | **4.22** | 48/81 |
| horn-regression | 3.33 | 3.83 | 45/81 |
| episodic-qud | 3.33 | 3.67 | 49/81 |
| beam-kernel | 3.28 | 3.72 | 45/81 |
| guided-synthesis | 3.28 | 3.72 | 49/81 |
| decision-table | 3.17 | 3.89 | 47/81 |

Ensemble leads both axes — partly because M6 selection dodges the worst failure surfaces
(smoke, nero-era), not because it reasons better. Only one case clears 5 on naturalness
(smoke 7/8); nero-era is the only group above 5 on correctness (6).

## What the v3 evidence shows (matters more than the scores)

1. **The strict checker is the biggest problem now**: 20 slots pass >=80% of auto checks
   with correctness <= 4 (animals-penguins and myth-busting 3/3 with corr 3;
   culture-romania 3/3 with corr 4; story-request 6/6 with corr 3-4). The mirror case —
   define-not-myth failing 3-4 of 6 with corr 5-6 — shows exact-match under-crediting
   honest paraphrase. The CASES' strict checks need redesign alongside any engine work.
2. **Convergence**: 13 byte-identical transcript pairs scored identically; episodic-qud
   shares guided-synthesis's transcript on 9 of 18 cases — little independent evidence.
3. **The proxy can rank, not score**: pooled Spearman 0.57 (moderate), but the metric
   sits ~4.2 points above the judge (7.59 vs 3.35). Per-strategy: ensemble 0.59,
   horn 0.58 (moderate), the rest 0.45-0.49 (weak). Coherence is unrelated to
   correctness (rho 0.17) — the two measure different things.
