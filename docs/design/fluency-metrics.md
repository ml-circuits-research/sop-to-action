# Fluency metric (offline KN trigram LM + pure-JS scorer)

No-LLM perplexity-style fluency for reply sentences. It **measures only**; it never generates text.
No npm dependency (`node:sqlite`), no neural LM, no network.

## Pieces

| Piece | File | Role |
| --- | --- | --- |
| Trainer | `tools/build-ngram-lm.py` | stdlib Python; trains interpolated Modified Kneser-Ney trigram + a short-reply dialogue LM + reply-length buckets into one sqlite file |
| Scorer | `eval/metrics/fluency.mjs` | reads the sqlite, `createFluencyScorer({ lmPath }).scoreReply(text, policy)` -> `{ flu, ppl, lenZ, flags }` |
| Policy | `knowledge/rules/eval/metrics-fluency.sop` | every threshold (`eval.fluency_policy` + `eval.penalty` wires), SchemaValidator-strict |
| Schema | `schemas/w.s2a.eval-metrics.schema.sop` | shared with the coherence worker; `eval.fluency_policy` is closed |
| Fixture | `test/fixtures/fluency-lm-tiny.sqlite` | tiny deterministic LM built by `test/fixtures/build-fluency-tiny.sh` |

## Model and formula (identical text in both source files)

Tokens: lowercase ASCII, keep `[a-z0-9]` and non-ASCII letters, split on everything else
(Unicode punctuation 0x2000-0x206f, nbsp, guillemets separate); digit-only tokens -> `<num>`;
types outside the capped vocabulary or below `rare_fold_count` -> `<unk>`. Sentences are padded
with two `<s>` on the left; scoring predicts every word plus `</s>`.

With `cc1`/`cc2` continuation counts, `c1`/`c2` raw counts, `C2(w1)=Σ cc2`, `CT(w1,w2)=Σ c3`,
modified-KN discounts `D_k` and count-of-counts `N_k`:

```
p1(w)       = cc1(w) / Σ_v cc1(v)
p2(w2|w1)   = (max(cc2(w1,w2) - D(cc2), 0) + G2(w1) * p1(w2)) / C2(w1)      G2 = D1*N1+D2*N2+D3*N3
p3(w3|w1w2) = (max(c3 - D(c3), 0) + G3(w1,w2) * p2(w3|w2)) / CT(w1,w2)      G3 = D1*N1+D2*N2+D3*N3
p(w)        = w3*p3 + w2*p2 + w1*p1        (fixed 0.1/0.3/0.6 order mixing)
```

`G` is a **count mass** (not divided by the context total). `C2(w1)==0` / `CT==0` -> back off one
order. For `w1 == <s>` nothing precedes, so `cc2` degenerates to the raw bigram count.
At the sentence-start context the escape mass therefore stays meaningful instead of collapsing.

Score: `ppl = exp(-Σ log p / Σ n_predicted)` (length-weighted over the reply's sentences);
`flu = 10 - clamp(ppl_scale * ln(ppl / ppl_ok), 0, 10)`; replies with `<= short_cutoff` tokens use
the short dialogue LM and are lifted to `short_floor` (an honest "No." is not punished);
`lenZ = (tokens - bucket mean) / bucket sd`; hygiene penalties are subtracted from the policy's
`eval.penalty` wires. Flags, in order: `HIGH-PPL`, `OVER-LEN`, `SHORT-OK`, `REPEAT`, `HYGIENE`.

## Why the anchors are ratios

The trainer stores `lm_meta.train_ppl` (its own corpus sample) next to the discounts, so the policy
expresses `ppl_ok_ratio` / `ppl_high_ratio` / `short_ppl_max_ratio` as multiples of that anchor.
Retraining the LM rescales the thresholds automatically; a 73k-sentence index and a 1600-row test
fixture calibrate with the same policy file. An absolute `ppl_ok` still wins if a policy provides
one. `rare_fold_count` folds rare types into `<unk>` so a single proper noun cannot decide a
sentence's score.

## Known limits

- A 3-gram LM over a few million tokens ranks rare-vocabulary sentences as surprising; that is why
  rare folding and the ratios exist. Discrimination between fluent-but-odd and word-salad is real
  but soft (≈8.0 vs ≈5.0 on the calibration sets).
- Fluency says nothing about truth or topic: the werewolf misconception reply scores high on
  purpose — that is the coherence metric's job.
- The scorer needs `build/fluency-lm.sqlite`; without it (or without the policy) it returns nulls.
- Only structural guards live in JS (no calibration numbers): a `window` below 2 is raised to 2, the
  repeated-clause penalty is capped at 3 extra occurrences, and a bucket sd is floored at 0.5 (the
  trainer applies the same floor when it writes `lm_len_stats`).
