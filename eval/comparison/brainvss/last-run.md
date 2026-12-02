# Eval last run

Run: 2026-12-02T13:47:10.255Z | seed 101 | nlu: brainvss | strategies: wire | cases: animals-penguins, astronomy-venus, chat-preference-in-edit, chat-preference-replacement, chat-preference-turn-scope, claim-check, classroom-moon-cards, culture-romania, define-not-myth, honest-unknown, instruction-compliance, introduction-story-and-math, introspection, math-utility, memory-preferences, museum-label-research, myth-busting, nero-era, qud-followup, rename-and-revise-story, repeat-compliment, smoke, social-not-facts, story-request, typo-and-clarify, wildchat-british-spelling, workshop-edit-sequence

## Results — nlu: brainvss

| Case | wire |
| --- | --- |
| animals-penguins | auto 0/3 · nat* 2.3 (f7.2 · c0.1 · weird 20/20) · nat — · corr — |
| astronomy-venus | auto 0/3 · nat* 2.2 (f7.2 · c0 · weird 20/20) · nat — · corr — |
| chat-preference-in-edit | auto 0/4 · nat* 2.5 (f7.2 · c0 · weird 4/4) · nat — · corr — |
| chat-preference-replacement | auto 0/8 · nat* 2.3 (f7.2 · c0 · weird 8/8) · nat — · corr — |
| chat-preference-turn-scope | auto 0/2 · nat* 2.9 (f7.2 · c0 · weird 2/2) · nat — · corr — |
| claim-check | auto 0/7 · nat* 2.3 (f7.2 · c0 · weird 10/10) · nat — · corr — |
| classroom-moon-cards | auto 1/6 · nat* 2.4 (f7.2 · c0.3 · weird 8/8) · nat — · corr — |
| culture-romania | auto 0/3 · nat* 2.2 (f7.2 · c0 · weird 20/20) · nat — · corr — |
| define-not-myth | auto 0/6 · nat* 4.9 (f6.8 · c4.6 · weird 6/11) · nat — · corr — |
| honest-unknown | auto 0/3 · nat* 2.3 (f7.2 · c0.3 · weird 20/20) · nat — · corr — |
| instruction-compliance | auto 0/7 · nat* 2.3 (f7.2 · c0 · weird 10/10) · nat — · corr — |
| introduction-story-and-math | auto 8/34 · nat* 3.0 (f7.4 · c0 · weird 16/19) · nat — · corr — |
| introspection | auto 1/5 · nat* 3.5 (f7.4 · c1.9 · weird 13/16) · nat — · corr — |
| math-utility | auto 0/3 · nat* 2.2 (f7.2 · c0.1 · weird 20/20) · nat — · corr — |
| memory-preferences | auto 0/3 · nat* 2.2 (f7.2 · c0.1 · weird 20/20) · nat — · corr — |
| museum-label-research | auto 6/6 · nat* 9.8 (f9.7 · c10 · weird 0/5) · nat — · corr — |
| myth-busting | auto 0/3 · nat* 2.2 (f7.2 · c0 · weird 20/20) · nat — · corr — |
| nero-era | auto 1/5 · nat* 4.1 (f7.7 · c2.5 · weird 12/16) · nat — · corr — |
| qud-followup | auto 0/7 · nat* 2.3 (f7.2 · c0.1 · weird 20/20) · nat — · corr — |
| rename-and-revise-story | auto 6/25 · nat* 4.3 (f7.3 · c3 · weird 8/12) · nat — · corr — |
| repeat-compliment | auto 1/4 · nat* 2.3 (f7.2 · c0 · weird 11/11) · nat — · corr — |
| smoke | auto 0/2 · nat* 2.5 (f7.2 · c0 · weird 4/4) · nat — · corr — |
| social-not-facts | auto 1/4 · nat* 2.3 (f7.2 · c0 · weird 11/11) · nat — · corr — |
| story-request | auto 2/11 · nat* 2.7 (f7.4 · c0.6 · weird 15/16) · nat — · corr — |
| typo-and-clarify | auto 0/7 · nat* 2.6 (f7.2 · c0.0 · weird 9/10) · nat — · corr — |
| wildchat-british-spelling | auto 0/3 · nat* 2.5 (f7.2 · c0 · weird 4/4) · nat — · corr — |
| workshop-edit-sequence | auto 10/10 · nat* 9.3 (f9.7 · c10 · weird 0/3) · nat — · corr — |

Per-strategy averages (nlu: brainvss):

- wire: naturalness — · correctness — (0/27 judged) · nat* 3.2 (flu 7.4 · coh 1.2 · rep 86% · weird 311/340) · auto 37/184 (20%)

## Legend

- `auto x/y` — deterministic answer checks passed out of scored checks.
- `nat* N (f.. c.. weird w/t)` — no-LLM naturalness proxy 0-10 for the case: `f` = mean sentence fluency (LM perplexity + hygiene), `c` = mean coherence (VSA relatedness to the turn context), `weird w/t` = replies flagged WEIRD out of assistant turns.
- `nat` — naturalness 1-10 (LLM judge): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- `corr` — correctness 1-10 (LLM judge): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.
- `—` — not judged yet.

### Wire execution evidence

Wire turns 340/340. Outcomes answered 15, missing_knowledge 11, unsupported 314. Selected replies 340/340. Attributed lineage 340/340.
Task results delivered on 14/340 measured wire turns. Delivery requires an answered route and a finding spoken in the reply. Unsupported fallback counts as a reply only.

| Stage | Runs | Inputs ready | Outputs attributed | Patch replay equal | Transfers | Receipts | Observations | Stalled | Stage status |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| lexical_admission | 340 | 340/340 | 340/340 | 340/340 | 762 | 340 | 0 | 0 | quiescent 340 |
| syntax_to_request | 340 | 340/340 | 340/340 | 340/340 | 2714 | 340 | 0 | 0 | quiescent 340 |
| request_to_plan | 340 | 340/340 | 340/340 | 340/340 | 488 | 340 | 0 | 0 | quiescent 340 |
| plan_to_invocation | 340 | 340/340 | 340/340 | 340/340 | 388 | 340 | 0 | 0 | quiescent 340 |
| invocation_to_result | 340 | 24/24 | 24/24 | 340/340 | 306 | 45 | 0 | 0 | quiescent 340 |
| result_to_reply | 340 | 340/340 | 340/340 | 340/340 | 1332 | 340 | 0 | 0 | quiescent 340 |
| reply_to_session | 340 | 340/340 | 340/340 | 340/340 | 806 | 340 | 0 | 0 | quiescent 340 |

The ratios show passing checks over measured checks. The value n/a indicates no applicable observations. Transfers count recorded non-control input→result links. These measures describe execution and provenance.

### Answer checks by wire outcome

| Outcome | Check type | Passed / measured | Unscored |
|---|---|---:|---:|
| answered | negative | 2/2 | 0 |
| answered | positive | 18/19 | 0 |
| answered | shape | 1/1 | 0 |
| missing_knowledge | positive | 0/3 | 0 |
| unsupported | negative | 10/10 | 0 |
| unsupported | positive | 2/141 | 0 |
| unsupported | shape | 4/8 | 0 |

Positive checks look for requested answer content or evidence. Negative checks look for forbidden content. Shape checks measure formatting or length. A passing check on an unsupported turn does not establish task delivery.
