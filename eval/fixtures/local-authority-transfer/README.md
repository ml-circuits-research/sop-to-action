# Local directive authority transfer

Fourteen authored English cases were frozen before review of either candidate. Four request full-source bullet lists with compatible coordinated count or wording clauses. Five add an independent operation, disjunction, or main-clause negation. Four cover closed single directives in extractive summary, edit, or reshape. One supplies an exact request and an extra audience phrase with no coordination.

The live arm replays one pinned reader snapshot through the real chat runtime. The typed arm independently constructs fourteen aligned SOP syntax graphs and runs schema-validated semantics and planning with exact current-passage evidence. Typed fixtures explicitly supply passage boundaries to isolate stage logic, so they cannot establish reader or source admission coverage. Only the live arm checks exact replies and traced public effects. In both arms the scorer checks verb spans against the original directive, exact passage bounds and ownership, and the original ordered coordination IDs. It records the reconstructed local proof and closed authority separately, and preserves reshape frames and residual node IDs. Exact delivery requires the original ordinal bullet occurrences or predeclared summary/edit content, the requested count where applicable, verified effect, and receipt-backed execution.

The first candidate had no coordination discharge. That historical arm expects four verified closed deliveries and keeps all other ten requests as no-route tests. The delivery view was frozen before the second candidate was reviewed. It counts the four compatible transformations as additional delivery positives and keeps six independent, negative, or unresolved requests as controls. This view uses the original gold text, source and count.

## Phase 1

| Live boundary | Baseline | Local authority |
| --- | ---: | ---: |
| Exact reconstructed pending local tuple, among eligible admitted graphs | 0/7 | 7/7 |
| Verified closed authority, including the extra audience request | 5/5 | 5/5 |
| Pending reshape frame with original coordination residual | 0/7 | 4/7 |
| Exact verified closed-request delivery | 4/4 | 4/4 |
| Historical no-route cases | 10/10 | 10/10 |

The source boundary is absent in one of eight affirmative coordinated requests. Another coordinated turn negates the requested main verb and has no affirmative local authority. All live reader statuses are `ok`. Semantics emptiness goes from 1/14 to 0/14. Planning, refinement, lowering and tool execution stay empty on 10/14 turns. Result and realization emit in every case, including fallbacks.

All eight typed affirmative coordinated cases move from absent local tuple to exact pending local tuple. Five form validated reshape frames and keep the original coordination as a residual. None plan a transformation. The three remaining cases are summary, edit or disjunction and never form reshape frames. Closed directive proofs stay 5/5. The audience request forms a reshape frame with the original audience and relation as residuals and stays outside planning. All fourteen typed goal presence, source, count and absence outcomes match the historical expectations.

## Phase 2

| Live arm, same frozen reads | Exact source | Linked semantics | Goal | Tool | Public effect | Verified delivery | Negative controls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 7/8 | 4/8 | 4/8 | 4/8 | 4/8 | 4/8 | 6/6 |
| Local authority | 7/8 | 7/8 | 4/8 | 4/8 | 4/8 | 4/8 | 6/6 |
| Nominal relation projection and discharge `cb001ac` | 7/8 | 7/8 | 5/8 | 5/8 | 5/8 | 5/8 | 6/6 |

The stage columns are cumulative. One of four additional compatible requests delivers exactly. Its two nominal projections reference the original `with` edge, the original ordered group and the two original target nominals. The frame's coverage is complete. The goal and receipt-backed public result preserve the exact input passage, count of two and both literal occurrences. The directive tuple still records its original coordination and has no closed directive proof. The separate coverage proof accounts for the coordination. All four prior exact transformations still deliver. Planning through tool execution is now empty in 9/14 turns.

The typed arm produces exact-source, exact-count goals for both noun coordination orders. The second order has no admitted source in the live snapshot, so its typed goal establishes a compiler path while the live turn remains unsupported. Both joined-clause requests still produce exact-source frames but retain the clause, its nominal and the original coordination as residuals. Neither emits a goal. The independent language operation also leaves its coordination residual, and all six negative controls stay without a goal or tool route. Phase 2 matches twelve of fourteen typed goals or expected absences, with the two missed goals on the joined-clause requests.

## Development replay

| Previously used panel | Baseline exact delivery | Phase 2 exact delivery | Controls preserved |
| --- | ---: | ---: | ---: |
| Output role | 2/10 | 3/10 | 6/6 |
| Quantity | 4/10 | 4/10 | 6/6 |
| Nominal | 7/9 | 7/9 | 6/6 |
| Relative source | 4/10 | 4/10 | 4/4 |
| Source selector | 8/11 | 8/11 | 4/4 |
| Reshape | 7/8 | 7/8 | 5/5 |

No prior delivery pass was lost. The earlier output-role panel's independently authored noun coordination goes from exact source only to linked semantics and complete delivery through the two candidates. Its exact-source / linked-semantic / delivery counts are 5/2/2 at baseline, 5/5/2 at phase 1, and 5/5/3 at phase 2. No earlier checkpoint entry was refreshed. This small authored study measures the displayed constructions.

## Provenance and reproduction

The chat gold digest is `f88de8fa1830a8b7713bb3f24c1d82569dd615b7c985826a9ece664cf495dd9b`. The typed grammar file SHA-256 is `fa6d16f84645b82c7e5e0fce23827237f03a76e5d7ce0c4f0ce00f4b8327c614`. The one live baseline capture at `f8be526` used reader runtime `7190d0cec2fb3142c4dc9553e3adcbe245ae509d` and checkpoint `v10-ka-c6-slim`, weights SHA-256 `454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`. All fourteen records preserve that per-read fingerprint. Parse digest `1e28781a4cb3aec515feeab94b179a0e4a2bf9040d242b3a16c295c93d03cb84` is identical for both candidates. Geometry comparison found zero changed projections for the fresh 14 or the earlier output-role 16.

Run from the repository root with the normal adjacent NLU checkout. The bundled syntax enables offline replay. The second phase uses the current runtime by default.

```sh
fixture=eval/fixtures/local-authority-transfer
node "$fixture/run.mjs" . --compatible-delivery
node "$fixture/run-typed.mjs" . --compatible-delivery
```

To replay the baseline and local-authority revisions, put each archive in a new directory with a sibling symlink. Omit `--compatible-delivery` for the historical no-discharge expectation. Add it for the eight-positive and six-control view.

```sh
for revision in f8be526 8ab2de3; do
  archive=".cache/local-authority-reproduction/$revision/sop-to-action"
  mkdir -p "$archive"
  git archive "$revision" | tar -x -C "$archive"
  ln -s "$(realpath ../soplang-nlu)" "$(dirname "$archive")/soplang-nlu"
  node "$fixture/run.mjs" "$archive"
  node "$fixture/run-typed.mjs" "$archive"
  node "$fixture/run.mjs" "$archive" --compatible-delivery
  node "$fixture/run-typed.mjs" "$archive" --compatible-delivery
  node "$fixture/geometry.mjs" "$archive" .
done
```

Development replays use their existing snapshots. Replace the first runtime argument with the archived runtime to recover the paired baseline.

```sh
node eval/fixtures/output-role-transfer/run.mjs .
node eval/fixtures/quantity-request-transfer/run.mjs . eval/fixtures/output-role-transfer/quantity.candidate.brainvss.json
node eval/fixtures/nominal-request-transfer/run.mjs . eval/fixtures/quantity-request-transfer/nominal.candidate.brainvss.json
node eval/fixtures/relative-source-transfer/run.mjs .
node eval/fixtures/source-selector-transfer/run.mjs . eval/fixtures/nominal-request-transfer/selector.candidate.brainvss.json
node eval/fixtures/reshape-transfer/run.mjs . eval/fixtures/source-selector-transfer/reshape.candidate.brainvss.json
```

The [saved report](results.json) contains exact per-turn receipt, effect, role and frame references. For development panels the candidate records contain only changed rows corresponding to the complete baseline rows.
