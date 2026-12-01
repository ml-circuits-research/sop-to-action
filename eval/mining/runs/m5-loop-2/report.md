# M5 mining loop — run m5-loop-2

Mine → Stage → 6-gate holdout validate → Ablate → Promote/Reject, all no-LLM.

## Ledger

- promoted: none (honest all-rejected outcome)
- rejected: `dc.mined.deny.smalltalk` (gate4_quality), `sal.mined.abstain.have_no_comment` (gate4_quality), `sal.mined.voice.i_felt` (gate4_quality), `sal.mined.voice.i_hope` (gate4_quality), `sal.mined.voice.i_hope_you` (gate4_quality), `sal.mined.voice.i_never` (gate4_quality), `sal.mined.voice.i_would_recommend` (gate4_quality), `sal.mined.voice.in_summary` (gate4_quality), `sal.mined.voice.in_your_body` (gate4_quality), `sal.mined.voice.when_considering` (gate4_quality), `sal.mined.gate.ask_prop` (gate4_quality)
- blocklist: `/home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/candidates/rejected-hashes.txt`
- decision file: `/home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/candidates/m5-loop-2/decision.md`

## Gates

| Gate | Verdict | Evidence |
| --- | --- | --- |
| 1 schema & units | PASS | schema:discourse.constraint: ok; schema:salience.rule: ok; wire ids unique: ok; manifest schema: ok; not blocklisted: ok; node --test: ok |
| 2 zero regression | PASS | auto checks hold on 15 case×strategy slot(s); intent 0.96 → 0.96 |
| 3 anti-cowardice | PASS | substantive 0.9933 → 0.9933 (≥ −0.02), clarify 0.0067 → 0.0067, abstain 0 → 0 (≤ +0.02) |
| 4 no-LLM quality | FAIL | weird 0/1 → 0/2, nat* 7.7/7.48 → 7.7/7.46, repeat 0/0.0352 → 0/0.0352 |
| 2–4 attribution | FAIL | 11 wire(s) measured alone: 11 rejected, 0 hold gates 2–4 alone |
| 5 generality & parsimony | FAIL | not reached — no wire holds gates 2–4 on its own |
| 6 ledger | PASS | every wire rejected with the gate that killed it (nothing promoted) |

## Before / after (held-out probes + eval cases)

| Metric | Baseline | After | Δ |
| --- | --- | --- | --- |
| probes: clarify rate | 0.0067 | 0.0067 | 0 |
| probes: abstain rate | 0 | 0 | 0 |
| probes: weird turns (coh < 4) | 0 | 0 | 0 |
| probes: nat* | 7.7 | 7.7 | 0 |
| probes: repeat rate | 0 | 0 | 0 |
| cases: auto passed | 30 | 30 | 0 |
| cases: weird turns | 1 | 2 | 1 |
| cases: nat* | 7.48 | 7.46 | -0.02 |
| intent eval: rate | 0.96 | 0.96 | 0 |

Baseline file: `/home/salboaie/work/sopworlds/sop-to-action/eval/mining/baselines/baseline.json` — Measured with NO mined appendix active (SOP_MINED_DIR/SOP_PREFS_DIR empty), so it is the pre-promotion reference every gate compares against. Regenerate with `node tools/validate-candidates.mjs --run-id <id> --capture-baseline`.
## `/eval` — the CLI table for both states

Rendered with `/eval`'s own formatter (eval/run-eval.mjs buildResultsTableLines/buildAverageLines)
over the mining measurements plus the applied judge scores. Read-only: `eval/last-run.json` is
never touched, so a mining run does not disturb the shared eval artifacts.

### Baseline (no mined appendix active)

Run: 2026-12-01T20:35:12.691Z | seed 101 | nlu: spacy
strategies: decision-table | cases: 15

### Results — nlu: spacy

| Case | decision-table |
| --- | --- |
| animals-penguins | auto 3/3 · nat* 7.0 (f4.7 · c9.2 · weird 0/20) · nat — · corr — |
| astronomy-venus | auto 1/3 · nat* 7.7 (f6.3 · c9.2 · weird 0/20) · nat — · corr — |
| claim-check | auto 1/7 · nat* 5.7 (f3.4 · c9.2 · weird 0/10) · nat — · corr — |
| culture-romania | auto 3/3 · nat* 8.2 (f7.3 · c9.2 · weird 0/20) · nat — · corr — |
| define-not-myth | auto 2/6 · nat* 7.6 (f5.6 · c9.6 · weird 0/11) · nat — · corr — |
| honest-unknown | auto 2/3 · nat* 7.6 (f6.5 · c8.6 · weird 1/20) · nat — · corr — |
| instruction-compliance | auto 1/7 · nat* 7.5 (f5.7 · c9.2 · weird 0/10) · nat — · corr — |
| math-utility | auto 2/3 · nat* 7.2 (f5.7 · c8.8 · weird 0/20) · nat — · corr — |
| memory-preferences | auto 1/3 · nat* 7.5 (f5.9 · c9.0 · weird 0/20) · nat — · corr — |
| myth-busting | auto 3/3 · nat* 7.6 (f6.2 · c9.1 · weird 0/20) · nat — · corr — |
| qud-followup | auto 5/7 · nat* 7.5 (f6.2 · c9 · weird 0/20) · nat — · corr — |
| repeat-compliment | auto 1/4 · nat* 7.6 (f6.8 · c8.8 · weird 0/11) · nat — · corr — |
| smoke | auto 2/2 · nat* 8.0 (f6.6 · c9.4 · weird 0/4) · nat 5 · corr 7 |
| social-not-facts | auto 1/4 · nat* 7.7 (f6.7 · c8.6 · weird 0/11) · nat — · corr — |
| typo-and-clarify | auto 2/7 · nat* 7.7 (f7.2 · c8.8 · weird 0/10) · nat — · corr — |

Per-strategy averages (nlu: spacy):

- decision-table: naturalness 5 · correctness 7 (1/15 judged) · nat* 7.5 (flu 6.1 · coh 9.0 · rep 4% · weird 1/227)

### After validation (the validated batch live)

Run: 2026-12-01T20:35:12.691Z | seed 101 | nlu: spacy
strategies: decision-table | cases: 15

### Results — nlu: spacy

| Case | decision-table |
| --- | --- |
| animals-penguins | auto 3/3 · nat* 7.0 (f4.7 · c9.2 · weird 0/20) · nat — · corr — |
| astronomy-venus | auto 1/3 · nat* 7.7 (f6.3 · c9.2 · weird 0/20) · nat — · corr — |
| claim-check | auto 1/7 · nat* 5.7 (f3.4 · c9.2 · weird 0/10) · nat — · corr — |
| culture-romania | auto 3/3 · nat* 8.2 (f7.3 · c9.2 · weird 0/20) · nat — · corr — |
| define-not-myth | auto 2/6 · nat* 7.6 (f5.6 · c9.6 · weird 0/11) · nat — · corr — |
| honest-unknown | auto 2/3 · nat* 7.3 (f6.3 · c8.2 · weird 2/20) · nat — · corr — |
| instruction-compliance | auto 1/7 · nat* 7.5 (f5.7 · c9.2 · weird 0/10) · nat — · corr — |
| math-utility | auto 2/3 · nat* 7.2 (f5.7 · c8.8 · weird 0/20) · nat — · corr — |
| memory-preferences | auto 1/3 · nat* 7.5 (f5.9 · c9.0 · weird 0/20) · nat — · corr — |
| myth-busting | auto 3/3 · nat* 7.6 (f6.2 · c9.1 · weird 0/20) · nat — · corr — |
| qud-followup | auto 5/7 · nat* 7.5 (f6.2 · c9 · weird 0/20) · nat — · corr — |
| repeat-compliment | auto 1/4 · nat* 7.6 (f6.8 · c8.8 · weird 0/11) · nat — · corr — |
| smoke | auto 2/2 · nat* 8.0 (f6.6 · c9.4 · weird 0/4) · nat 5 · corr 7 |
| social-not-facts | auto 1/4 · nat* 7.7 (f6.7 · c8.6 · weird 0/11) · nat — · corr — |
| typo-and-clarify | auto 2/7 · nat* 7.7 (f7.2 · c8.8 · weird 0/10) · nat — · corr — |

Per-strategy averages (nlu: spacy):

- decision-table: naturalness 5 · correctness 7 (1/15 judged) · nat* 7.5 (flu 6.0 · coh 9.0 · rep 4% · weird 2/227)

## Calibration (`node tools/calibrate-metrics.mjs` output)

Judge scores: `/home/salboaie/work/sopworlds/sop-to-action/eval/judge/scores.json` — 1 case×strategy slot(s) covered. They were awarded on a previous `eval/last-run.json`, so the pairing here is orientation only, not a measurement of the candidate state.

### Baseline

Metric calibration — run 2026-12-01T20:35:12.691Z · seed 101 · metric "natAuto" vs judge naturalness (Spearman rho)

| Strategy | pairs | rho | band | metric mean | judge mean |
| --- | --- | --- | --- | --- | --- |
| decision-table | 1 | — | needs 3 pairs | 8.01 | 5.00 |
| all | 1 | — | needs 3 pairs | 8.01 | 5.00 |

rho = rank agreement (1 = the metric orders cases exactly like the judge, 0 = no relation, <0 = inverted). Bands: |rho|>=0.3 weak · |rho|>=0.5 moderate · |rho|>=0.7 strong; a coefficient is reported only from 3 pairs on.

### After validation

Metric calibration — run 2026-12-01T20:35:12.691Z · seed 101 · metric "natAuto" vs judge naturalness (Spearman rho)

| Strategy | pairs | rho | band | metric mean | judge mean |
| --- | --- | --- | --- | --- | --- |
| decision-table | 1 | — | needs 3 pairs | 8.01 | 5.00 |
| all | 1 | — | needs 3 pairs | 8.01 | 5.00 |

rho = rank agreement (1 = the metric orders cases exactly like the judge, 0 = no relation, <0 = inverted). Bands: |rho|>=0.3 weak · |rho|>=0.5 moderate · |rho|>=0.7 strong; a coefficient is reported only from 3 pairs on.
