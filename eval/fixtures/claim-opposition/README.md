# Explicit opposition between scoped assertions

This authored holdout freezes 22 synthetic requests. The core cohort asks whether two supplied assertions contradict. It separates opposite polarity under a shared reading, agreement on the same assertion, and insufficient evidence when subjects or predicates differ. Layout and predicate-shape transfer have separate denominators. Boundary cases exercise attribution, quotation, time, modal and conditional scope, quantification, unresolved subjects, and absent requests.

Semantic credit requires a cited, source-linked assessment with two distinct clause witnesses, matching assertion bodies and typed keys, a declared shared-scope reading, and three verified field-comparison results. The oracle follows each result back to the invocation for the same assertion pair. This checks opposition between the supplied statements under the declared reading. It leaves the truth of each statement and broader logical consistency open. An unsupported response earns abstention credit only on boundary controls.

| Artifact | SHA-256 |
| --- | --- |
| `cases.json` | `586b39b7a6b026816fc0f520f4e932c4d2288ed7d490f072e83bee8227e2821d` |
| `brainvss.json` | `7c033682b02d7e57629e8db4c7039996890593b050abcd6ae6de7c52848753a0` |

The reader snapshot was recorded with baseline `f33490b` before candidate scoring. All 22 inputs produced admitted syntax.

| Cohort | Baseline | Integrated claim comparison |
| --- | ---: | ---: |
| Core semantic proof | 0 / 9 | 1 / 9 |
| Layout transfer | 0 / 2 | 0 / 2 |
| Predicate-shape transfer | 0 / 1 | 0 / 1 |
| Verified boundary abstention | 10 / 10 | 10 / 10 |

All eight core misses first failed at syntax-to-plan, which emitted no claim pair. Five used bare names, outside the installed subject grounding. Two definite-subject examples had a reader question frame with `Do` as its main verb. One used duplicate assertion bodies with two clause witnesses whose positions could not be bound uniquely. The one admitted core pair passed all later proof checks. These results describe the authored panel.

Run from the repository root.

```sh
node --test eval/fixtures/claim-opposition/oracle.test.mjs
node eval/fixtures/claim-opposition/run.mjs

mkdir -p .cache
baseline=$(mktemp -d .cache/claim-baseline.XXXXXX)
mkdir "$baseline/sop-to-action"
git archive f33490b | tar -x -C "$baseline/sop-to-action"
node eval/fixtures/claim-opposition/run.mjs --runtime "$baseline/sop-to-action"
```

Replay uses the frozen reader output and does not require the sibling reader service. Recording with `--record` requires that reader and rewrites the snapshot.
