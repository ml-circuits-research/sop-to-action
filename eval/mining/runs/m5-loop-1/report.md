# M5 mining loop — run m5-loop-1

Mine → Stage → 6-gate holdout validate → Ablate → Promote/Reject, all no-LLM.

## Ledger

- promoted: none (honest all-rejected outcome)
- rejected: `dc.mined.deny.smalltalk` (gate4_quality), `sal.mined.abstain.have_no_comment` (gate4_quality), `sal.mined.voice.i_felt` (gate4_quality), `sal.mined.voice.i_hope` (gate4_quality), `sal.mined.voice.i_hope_you` (gate4_quality), `sal.mined.voice.i_never` (gate4_quality), `sal.mined.voice.i_would_recommend` (gate4_quality), `sal.mined.voice.in_summary` (gate4_quality), `sal.mined.voice.in_your_body` (gate4_quality), `sal.mined.voice.when_considering` (gate4_quality), `sal.mined.gate.ask_prop` (gate4_quality)
- blocklist: `/home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/candidates/rejected-hashes.txt`
- decision file: `/home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/candidates/m5-loop-1/decision.md`

## Gates

| Gate | Verdict | Evidence |
| --- | --- | --- |
| 1 schema & units | PASS | schema:discourse.constraint: ok; schema:salience.rule: ok; wire ids unique: ok; manifest schema: ok; not blocklisted: ok; node --test: ok |
| 2 zero regression | PASS | auto checks hold on 15 case×strategy slot(s); intent 0.96 → 0.96 |
| 3 anti-cowardice | PASS | substantive 0.9933 → 0.9933 (≥ −0.02), clarify 0.0067 → 0.0067, abstain 0 → 0 (≤ +0.02) |
| 4 no-LLM quality | FAIL | weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| 5 generality & parsimony | FAIL | not reached — gate4_quality rejected the batch |
| 6 ledger | PASS | rejections recorded (nothing promoted) |

## Before / after (held-out probes + eval cases)

| Metric | Baseline | After | Δ |
| --- | --- | --- | --- |
| probes: clarify rate | 0.0067 | 0.0067 | 0 |
| probes: abstain rate | 0 | 0 | 0 |
| probes: weird turns (coh < 4) | 3 | 3 | 0 |
| probes: nat* | 7.32 | 7.32 | 0 |
| probes: repeat rate | 0 | 0 | 0 |
| cases: auto passed | 27 | 27 | 0 |
| cases: weird turns | 1 | 2 | 1 |
| cases: nat* | 7.38 | 7.35 | -0.03 |
| intent eval: rate | 0.96 | 0.96 | 0 |

Baseline file: `/home/salboaie/work/sopworlds/sop-to-action/eval/mining/baselines/baseline.json` — Measured with NO mined appendix active (SOP_MINED_DIR/SOP_PREFS_DIR empty), so it is the pre-promotion reference every gate compares against. Regenerate with `node tools/validate-candidates.mjs --run-id <id> --capture-baseline`.
