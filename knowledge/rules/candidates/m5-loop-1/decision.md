# Mined run m5-loop-1 — gate decisions

- command: `node tools/validate-candidates.mjs --run-id m5-loop-1 --capture-baseline`
- measured at: 2026-12-01T18:18:15.489Z
- baseline: `/home/salboaie/work/sopworlds/sop-to-action/eval/mining/baselines/baseline.json` (captured 2026-12-01T18:16:44.311Z)
- held-out probes: `eval/mining/probe/probes.jsonl` (200 locked prompts, never seen by the miner)
- eval strategies in gate 2: decision-table
- leave-one-out scope: probes
- run status: all-rejected

## Gates

| Gate | Verdict | Evidence |
| --- | --- | --- |
| 1 schema & units | PASS | schema:discourse.constraint: ok; schema:salience.rule: ok; wire ids unique: ok; manifest schema: ok; not blocklisted: ok; node --test: ok |
| 2 zero regression | PASS | auto checks hold on 15 case×strategy slot(s); intent 0.96 → 0.96 |
| 3 anti-cowardice | PASS | substantive 0.9933 → 0.9933 (≥ −0.02), clarify 0.0067 → 0.0067, abstain 0 → 0 (≤ +0.02) |
| 4 no-LLM quality | FAIL | weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| 5 generality & parsimony | FAIL | not reached — gate4_quality rejected the batch |
| 6 ledger | PASS | rejections recorded (nothing promoted) |

## Wires

| Wire | Type | Support | Prompts | Gate reached | Status | Reason |
| --- | --- | --- | --- | --- | --- | --- |
| `dc.mined.deny.smalltalk` | discourse.constraint | 7 | 7 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.abstain.have_no_comment` | salience.rule | 29 | 29 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.gate.ask_prop` | salience.rule | 4 | 4 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.voice.i_felt` | salience.rule | 8 | 8 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.voice.i_hope` | salience.rule | 30 | 30 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.voice.i_hope_you` | salience.rule | 14 | 14 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.voice.i_never` | salience.rule | 8 | 7 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.voice.i_would_recommend` | salience.rule | 11 | 11 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.voice.in_summary` | salience.rule | 10 | 10 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.voice.in_your_body` | salience.rule | 11 | 11 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |
| `sal.mined.voice.when_considering` | salience.rule | 9 | 9 | gate4_quality | rejected | batch measurement failed gate4_quality: weird 3/1 → 3/2, nat* 7.32/7.38 → 7.32/7.35, repeat 0/0.0485 → 0/0.0485 |

## Before / after on the held-out split

| Metric | Baseline | Candidate | Δ |
| --- | --- | --- | --- |
| probes: substantive rate (150 answerable) | 0.9933 | 0.9933 | 0 |
| probes: clarify rate | 0.0067 | 0.0067 | 0 |
| probes: abstain rate | 0 | 0 | 0 |
| probes: weird turns (coh < 4) | 3 | 3 | 0 |
| probes: nat* | 7.32 | 7.32 | 0 |
| probes: repeat rate | 0 | 0 | 0 |
| cases: auto passed | 27 | 27 | 0 |
| cases: weird turns | 1 | 2 | 1 |
| cases: nat* | 7.38 | 7.35 | -0.03 |
| intent eval: rate | 0.96 | 0.96 | 0 |

Rejected canonical hashes appended this run: 0.
