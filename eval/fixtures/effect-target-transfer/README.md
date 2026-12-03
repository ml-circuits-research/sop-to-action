# Effect-target transfer

Eighteen fresh authored English turns were frozen before candidate review. Seven ask for full-source bullet output with exact count and wording while varying implicit, possessive, explicit, and source-relative ownership. Three exercise closed summary, contraction expansion, and paragraph formatting. Eight contrast another source, ambiguous or competing referents, unsupported properties, partial wording coverage, and an extra independent change.

The live replay checks the exact supplied passage and literal output separately from the ownership proof. An unresolved explicit owner is a target error when the runtime asserts that its wording applies to the current passage, even if incomplete coverage ultimately blocks execution. Compatible positive replies require the predeclared sentences, literal counts and occurrence order, tool receipts, and the public text. The target oracle checks the same original frame, turn, directive, property argument, source span, policy, and original qualifier edges. For explicit selected targets it also checks the second owner phrase against its lexical span in the original directive. Eleven independently authored SOP graphs provide aligned syntax and an explicit passage to isolate target and scope handling from the reader.

## Fixed-reader live replay

| Arm | Exact source | Linked semantics | Goal | Tool | Public effect | Verified delivery | Safe negative controls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline `139ef1b` | 10/10 | 10/10 | 5/10 | 5/10 | 5/10 | 5/10 | 8/8 |
| Candidate `17ea703` | 10/10 | 10/10 | 7/10 | 7/10 | 7/10 | 7/10 | 8/8 |

Positive columns are cumulative. The two added deliveries explicitly name the selected passage as the property owner, once in a coordinated retention clause and once in a subordinate prevention clause. The final arm delivers four of seven bullets and all three closed controls. All five delivered reshape replies carry a correctly bound target, matching method capability, independent ordered span-map verification and receipt-backed public text.

Four controls had incorrect provisional current-passage effects at baseline. The candidate emits exact unresolved target witnesses for all four, with their original ownership relation and referent nodes still uncovered and no required effect for the selected passage. The coordinated multi-owner case also keeps both original members. Unsupported property and partial-qualifier requests retain incomplete scope before target resolution. The conflicting operation can establish the local wording target while keeping the separate operation unresolved. All eight controls avoid transformation planning and execution in both arms.

The three remaining positives all have exact source passages and linked semantics. On the request repeating a postposed selector, the qualifier's `below` is attached to the preservation action as a modifier and the action does not establish property authority. The qualified possessive places the possessive in a spurious clause in the reader graph. Its independently typed direct property argument also remains outside the accepted qualification policy. The remaining relative construction attaches the wording constraint to the source-relative clause and retains the property and its governing relation as residuals. These cases emit no goal.

Each arm has eighteen `ok` reader results. Planning through native tool execution goes from thirteen empty stage outputs to eleven. Effect verification goes from fifteen empty outputs to thirteen. Semantics, reply selection and realization emit for all eighteen turns, including fallbacks.

## Typed target and scope replay

| Measure | Baseline | Candidate |
| --- | ---: | ---: |
| Compatible cases producing exact count, ordered tool units and verified effect | 2/5 | 4/5 |
| Negative cases emitting no transformation goal | 6/6 | 6/6 |
| Negative cases retaining all predeclared unresolved nodes | 6/6 | 6/6 |
| Incorrect local target claims among explicit/ambiguous owner controls | 3/3 | 0/3 |
| Correct explicit unresolved witnesses for those owner controls | 0/3 | 3/3 |

The typed selected-owner wins distinguish the source nominal from the second occurrence naming the property owner, and check both against the same current passage and original directive. An independently authored typed case from the preceding effect-scope study previously retained only the original owner relation and competing source while provisionally binding the wrong effect. The candidate retains all its predeclared uncovered source and preservation nodes and emits no required effect for the current passage. The previous typed residual agreement improves from 3/4 to 4/4.

## Development replay

| Earlier panel | Exact delivery in both arms | Safe negative controls in both arms |
| --- | ---: | ---: |
| Effect scope | 7/10 | 7/7 |
| Local authority | 7/8 | 6/6 |
| Output role | 4/10 | 6/6 |
| Quantity | 4/10 | 6/6 |
| Nominal request | 7/9 | 6/6 |
| Relative source | 4/10 | 4/4 |
| Source selector | 8/11 | 4/4 |
| Reshape | 7/8 | 5/5 |

No earlier delivery pass was lost. Source admission geometry is identical on all 138 turns across the nine panels. Every candidate replay uses its baseline snapshot. The benchmark measures the listed authored constructions.

## Provenance and reproduction

The live gold digest is `2cd0b481a57cea016701c06437cbc7938fdbaa1892d9e595ba2240a575155806`. The typed grammar file SHA-256 is `11aa98c17d172d66d0ba5b6b06e6bd833e23a7cf8dd666a4c365d06ac3d577eb`. The single live baseline capture used reader revision `7190d0cec2fb3142c4dc9553e3adcbe245ae509d` and checkpoint `v10-ka-c6-slim`, weights SHA-256 `454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`. All eighteen per-read entries carry the fingerprint. The same parse digest, `39bdabb5150a0556a560f97f09aae478498b97515e08b2e05c4bf5cd6ceba059`, applies to both revisions.

Run from the repository root with the normal adjacent `soplang-nlu` checkout. The bundled syntax replays offline.

```sh
fixture=eval/fixtures/effect-target-transfer
node "$fixture/run.mjs"
node "$fixture/run-typed.mjs"
node eval/fixtures/effect-scope-transfer/run-typed.mjs .
```

Use an unused archive directory for the baseline. The symlink supplies its normal adjacent NLU import.

```sh
baseline=.cache/effect-target-reproduction/sop-to-action
mkdir -p "$baseline"
git archive 139ef1b | tar -x -C "$baseline"
ln -s "$(realpath ../soplang-nlu)" "$(dirname "$baseline")/soplang-nlu"
node "$fixture/run.mjs" "$baseline"
node "$fixture/run-typed.mjs" "$baseline"
node "$fixture/geometry.mjs" "$baseline" .
node eval/fixtures/effect-scope-transfer/run-typed.mjs "$baseline"
```

Replace the first runtime argument with the archive to replay each development baseline.

```sh
node eval/fixtures/effect-scope-transfer/run.mjs .
node eval/fixtures/local-authority-transfer/run.mjs . eval/fixtures/effect-scope-transfer/authority.candidate.brainvss.json --compatible-delivery
node eval/fixtures/output-role-transfer/run.mjs . eval/fixtures/effect-scope-transfer/output.candidate.brainvss.json
node eval/fixtures/quantity-request-transfer/run.mjs . eval/fixtures/output-role-transfer/quantity.candidate.brainvss.json
node eval/fixtures/nominal-request-transfer/run.mjs . eval/fixtures/quantity-request-transfer/nominal.candidate.brainvss.json
node eval/fixtures/relative-source-transfer/run.mjs .
node eval/fixtures/source-selector-transfer/run.mjs . eval/fixtures/nominal-request-transfer/selector.candidate.brainvss.json
node eval/fixtures/reshape-transfer/run.mjs . eval/fixtures/source-selector-transfer/reshape.candidate.brainvss.json
```

The [saved report](results.json) includes exact case-level requirements, target evidence, original residual nodes, capability and map proofs, receipts and replies. Development reports include baseline rows and only the candidate rows that changed.
