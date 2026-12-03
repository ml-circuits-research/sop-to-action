# Native artifact structure preparation

`prepareNativeArtifactStructures(a3.circuit)` is an opt-in A4 view. It emits a `plan.native_artifact_preparation` seed for an eligible structure method with a directly bound creation theme. The seed cites the eligible method candidate, binding, event, port and nominal along with the ordinary refinement for the same obligation. That refinement carries its own status and blockers. Local nominal-to-nominal qualifiers are cited when their attachment is unambiguous and their targets are exclusive to that relation. The input circuit retains other attachments and alternatives.

The seed has `authority=none` and supplies only grounded structure evidence. The preparation circuit also retains pending method candidates and their bindings and blockers. A5 consumes `result.refinement.circuit`. [Rules](../../../../knowledge/stages/native-artifact-preparation/rules.sop) · [Wire schema](../../../../knowledge/schema/planning/native-artifact-preparation.sop)

The replay groups the frozen 480 official turns and 1,358 natural turns by A4 blocker and A3 event frame. Creation is the largest explicitly typed action family among obligations with method availability as the sole blocker. That family has 232 obligations, including 209 supported theme roles, 19 with alternatives and four open. Support for a nominal role is the structural precondition for preparation. The method binder also checks required bindings, response constraints and reference uncertainty. General writing still needs an executable way to fulfil the requested artifact specification. A rewrite method would need explicit edit operands and verified source payloads beyond the syntax-only evidence.

The replay produced 201 preparations, including 100 official and 101 natural cases. The preparations preserve 138 local qualifier relations across 128 obligations. All 201 preparation sources still have pending execution.

The paired artifact controls validate the exact A3-to-A4 evidence, transfer to an unseen artifact nominal and alternate SOP declaration, and abstention for missing, competing, negated or unresolved ports. The A5 through A7 checks distinguish structure preparation from execution. One control supplies an independently licensed record read on the same obligation. The structure seed and executable read each retain their own evidence and authority. [Replay receipt](receipt.json) · [Stage controls](../../test/native-artifact-preparation.test.mjs)

```sh
node libs/planning/eval/native-artifact-preparation/run.mjs | diff -u libs/planning/eval/native-artifact-preparation/receipt.json -
node --test libs/planning/test/native-artifact-preparation.test.mjs
npm run review:sop
```

For an archived SQLite release, pass `--pack-directory` with the directory containing `browser.sqlite` at the digest in the receipt.
