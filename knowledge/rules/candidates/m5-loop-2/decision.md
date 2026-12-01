# Mined run m5-loop-2 — gate decisions

- command: `node tools/validate-candidates.mjs --run-id m5-loop-2 --capture-baseline --attribution per-wire --ablation probes --strategies decision-table`
- measured at: 2026-12-01T21:00:35.274Z
- baseline: `/home/salboaie/work/sopworlds/sop-to-action/eval/mining/baselines/baseline.json` (captured 2026-12-01T20:35:12.691Z)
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
| 4 no-LLM quality | FAIL | weird 0/1 → 0/2, nat* 7.7/7.48 → 7.7/7.46, repeat 0/0.0352 → 0/0.0352 |
| 2–4 attribution | FAIL | 11 wire(s) measured alone: 11 rejected, 0 hold gates 2–4 alone |
| 5 generality & parsimony | FAIL | not reached — no wire holds gates 2–4 on its own |
| 6 ledger | PASS | every wire rejected with the gate that killed it (nothing promoted) |

## Wires

| Wire | Type | Support | Prompts | Gate reached | Status | Reason |
| --- | --- | --- | --- | --- | --- | --- |
| `dc.mined.deny.smalltalk` | discourse.constraint | 7 | 7 | gate4_quality | rejected | isolated: this wire alone does the damage — case weird 1 → 2; honest-unknown/decision-table weird 1 → 2 |
| `sal.mined.abstain.have_no_comment` | salience.rule | 29 | 29 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |
| `sal.mined.gate.ask_prop` | salience.rule | 4 | 4 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |
| `sal.mined.voice.i_felt` | salience.rule | 8 | 8 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |
| `sal.mined.voice.i_hope` | salience.rule | 30 | 30 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |
| `sal.mined.voice.i_hope_you` | salience.rule | 14 | 14 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |
| `sal.mined.voice.i_never` | salience.rule | 8 | 7 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |
| `sal.mined.voice.i_would_recommend` | salience.rule | 11 | 11 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |
| `sal.mined.voice.in_summary` | salience.rule | 10 | 10 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |
| `sal.mined.voice.in_your_body` | salience.rule | 11 | 11 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |
| `sal.mined.voice.when_considering` | salience.rule | 9 | 9 | gate4_quality | rejected | inert: no damage on its own, but no measurable gain on the held-out split either — weird 0/1 → 0/1, nat* 7.7/7.48 → 7.7/7.48, repeat 0/0.0352 → 0/0.0352 |

## Before / after on the held-out split

| Metric | Baseline | Candidate | Δ |
| --- | --- | --- | --- |
| probes: substantive rate (150 answerable) | 0.9933 | 0.9933 | 0 |
| probes: clarify rate | 0.0067 | 0.0067 | 0 |
| probes: abstain rate | 0 | 0 | 0 |
| probes: weird turns (coh < 4) | 0 | 0 | 0 |
| probes: nat* | 7.7 | 7.7 | 0 |
| probes: repeat rate | 0 | 0 | 0 |
| cases: auto passed | 30 | 30 | 0 |
| cases: weird turns | 1 | 2 | 1 |
| cases: nat* | 7.48 | 7.46 | -0.02 |
| intent eval: rate | 0.96 | 0.96 | 0 |

Rejected canonical hashes appended this run: 11.
