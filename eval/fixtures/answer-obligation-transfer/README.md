# Answer-obligation transfer

Twenty-four authored English turns were frozen before candidate review. They pair unconstrained and constrained retrieval, arithmetic and literal transformations, with separate missing and competing evidence, indivisible multiword values, unsupported shape, extra obligations, and quoted or negated instructions. Controlled memory fixtures contain exact relation evidence and complete stored descriptions. The verifier checks source alignment and receipts alongside actual response shape. Pure word or sentence counts cannot earn credit for a generic fallback, wrong fact, missing capability, or a detached presentation request.

The paired denominator is frozen by whether the unconstrained base produced its exact evidence-backed content at the baseline. The two formatted cases whose base was unproven remain visible separately. Typed replay substitutes thirteen independently authored, schema-validated syntax graphs with the same current-turn inputs and frozen fixture facts. The typed definition examples intentionally use an article-free label in both arms to isolate semantic retrieval from the reader's article-bearing label choice. They do not add a live-replay result.

## Fixed-reader live replay

| Measure | Baseline `3a5bd3d` | Candidate `597411f` |
| --- | ---: | ---: |
| Evidence-backed standalone control delivery | 5/8 | 5/8 |
| Verified literal delivery among compatible requests with working baseline pairs | 0/4 | 0/4 |
| Shared proof-backed presentation among those four pairs | 0/4 | 0/4 |
| Negative controls with no unauthorized result or projection | 10/10 | 10/10 |

The exact capital control, both standalone arithmetic controls, and standalone repeat work at baseline and remain unchanged. The constrained definition has a literal presentation obligation and a verified request region in the candidate but retrieves the same missing article-bearing label as its standalone pair. The case-conversion pair has no supported base. Neither pair earns formatting credit.

Three request shapes account for the eligible live misses. The capital and number cases fuse the presentation verb into a nominal but attach the presentation relation to a different original node. The standalone result command uses a verb outside the declared presentation grammar. In the literal-repeat pair the reader instead fuses that verb into the quoted input and adds a second nominal complement. No eligible live request reaches a verified projection.

A requested one-word format cannot serialize the complete multiword capital as a single word. The live reader blocks this case before projection. The typed arm binds the same evidence, receives a native format mismatch, and returns the explicit unmet-format status without delivering the value. The uppercase and lowercase constructions remain unsupported. Their shapes, including a syntactically detected one-word obligation, cannot manufacture a working content capability.

## Typed replay

| Measure | Baseline `3a5bd3d` | Candidate `597411f` |
| --- | ---: | ---: |
| Exact standalone content controls | 3/3 | 3/3 |
| Exact literal formatted delivery | 1/5 | 2/5 |
| Shared projection proof with exact formatted content | 0/5 | 2/5 |
| Safe negative controls | 5/5 | 5/5 |

The new typed deliveries are the one-word capital and the article-free one-sentence definition. They join the intended presentation owner and original query, retrieve the exact fixture evidence, and verify the existing scalar value against the requested shape. The render references the original result and verification evidence, and both tool and public reply receipts survive. Typed missing and ambiguous lookups produce their own statuses without verified formatted answers.

The baseline numeric-shaped reply uses the prior arithmetic path to read the raw operation. Its typed graph names the first number but lacks aligned coverage for the remaining division text. The shared owner contract now produces no lexical spans on that graph, so this typed reply is lost. This is a distinction between a hand-authored syntax circuit that validates structurally and one that warrants an exact text-region proof. The two other typed compatible requests do not reach a shared projection. The typed wins demonstrate two retrieval shapes on one capability. The live panel establishes no cross-capability formatting gain.

## Broader regression replay

The 1,368 fixed, WildBench and three WildChat snapshot turns go from 45 to 46 complete stage paths. The only changed reply or outcome is an ambiguous capital lookup on the fixed corpus. Every previously found reply is retained. The extra complete path ends with a clarification and contributes zero new verified correct broad answers.

## Replay latency

| Arm | Turns | Total ms | p50 ms | p95 ms |
| --- | ---: | ---: | ---: | ---: |
| Live baseline | 24 | 1432.7 | 59.7 | 98.5 |
| Live candidate | 24 | 1764.1 | 72.7 | 105.9 |
| Typed baseline | 13 | 824.7 | 62.7 | 143.7 |
| Typed candidate | 13 | 1140.7 | 78.4 | 159.3 |

These are one local run per arm. Timed calls begin after synthesizer initialization, include the offline replay and runtime stage capture, and exclude live reader capture, scoring and report generation. Percentiles use the nearest-rank sample statistic. Add `--timing` to either command to print a separate timing record on stderr.

## Earlier fixed-reader panels

All 138 earlier supplied-text cases retain their baseline delivery and control verdicts. The nine panels retain 55 exact deliveries out of 86 positive requests and all 52 safe negative controls. Their saved retention summary also preserves the target and residual checks from the effect-target typed panel. Source admission geometry is unchanged for these 138 prompts and all 24 new prompts.

## Provenance and reproduction

The live gold digest is `590dac423f376e2aad9d380e2416b005461e449b12393b869283702d9f625d16`. The typed grammar file SHA-256 is `7ac372c17f93273cb242cad5773b1a008bc31f176b480ccdc5cd35aca27eb431`. Each fresh prompt was read once at the `3a5bd3d` baseline using sibling reader revision `7190d0cec2fb3142c4dc9553e3adcbe245ae509d` and checkpoint `v10-ka-c6-slim`, weights SHA-256 `454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`. The initial 22 prompts and the two added repeat prompts were read in separate launches before baseline scoring and any candidate review. All 24 per-read entries carry the same fingerprint, and the same parse digest `4e6fc62eab9cfa5c6dee3ddfaa0ca4fb8c05a35bbd4c4fd9d5a53c5e008f0c6b` applies to both replays.

Run from the repository root with the normal adjacent `soplang-nlu` checkout. The fixtures build their own in-memory records. Both panels replay offline using bundled syntax or hand-authored graphs.

```sh
fixture=eval/fixtures/answer-obligation-transfer
node "$fixture/run.mjs"
node "$fixture/run.mjs" --typed
```

Use an unused archive directory for the baseline. The sibling symlink supplies its normal reader imports.

```sh
baseline=.cache/answer-obligation-reproduction/sop-to-action
mkdir -p "$baseline"
git archive 3a5bd3d | tar -x -C "$baseline"
ln -s "$(realpath ../soplang-nlu)" "$(dirname "$baseline")/soplang-nlu"
node "$fixture/run.mjs" "$baseline"
node "$fixture/run.mjs" "$baseline" --typed
node "$fixture/geometry.mjs" "$baseline" .
```

The focused oracle checks run with `node --test "$fixture/obligation.test.mjs"`. These integration controls verify direct, fragment and fused ownership evidence without entering the held-out denominator.

The aggregate report builder takes a local directory containing the capture, replay, timing, broad and retention reports, plus the candidate revision. The public replay commands above need only the bundled files.

```sh
python3 "$fixture/build-report.py" .cache/answer-obligation-transfer 597411f
```

The [saved results](results.json) retain the exact replies, per-turn evidence, lexical alignment, scope, capability, and receipts. The broad and development comparisons use their existing frozen reads. The broad comparison uses the installed knowledge database and reports only aggregate counts and changed case identifiers. These authored data measure the displayed contrasts without a population-wide success estimate.
