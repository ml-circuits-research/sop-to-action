# IFEval transfer panel

The original A2 diagnostic uses 220 IFEval prompts. This panel covers the 321 remaining distinct English prompts in the same pinned release. The partition uses normalized prompt equality and was frozen before running the three new A2 rule families on it. Both sets share benchmark authors and instruction families. Transfer here tests unseen formulations within IFEval.

The native archive contains a single BrainVSS reading or an explicit missing reading for each prompt. The separate labels are derived from the publisher's JSON-format and exact paragraph-count annotations. A2 receives only native syntax plus typed turn identity. The scorer opens the annotations after interpreting all 321 turns. A feature hit requires an owned, scope-checked candidate with the expected dimension, value and, where applicable, amount. Unlabelled examples are outside the precision denominator.

The prior interpreter at `e2e6c07` received syntax on 307 turns and produced goals on 280. It recovered zero of seven JSON annotations and zero of eighteen exact paragraph counts. The baseline includes the source hash, per-case observations and aggregate counts. [Prior strategy](baseline-e2e6c07.json) · [Frozen capture manifest](manifest.json)

The expanded A2 rules produced goals on 302 of 321 turns. They recovered one of the seven JSON requirements and two of the eighteen exact paragraph counts. Five turns had at least one scoped constraint candidate of any kind. The diagnostic panel used during development recovered 11/19. [Independent result](result.json)

Reproduce from the root of this repository. The first four commands prepare or refresh the archive. A normal evaluation needs only the last command and the checked-in archive.

```sh
node libs/semantics/eval/official-benchmarks/ifeval/prepare.mjs
node libs/semantics/eval/official-benchmarks/ifeval/transfer/prepare.mjs
node libs/semantics/eval/official-benchmarks/capture.mjs --pool ifeval-transfer
node libs/semantics/eval/official-benchmarks/ifeval/transfer/freeze.mjs
node libs/semantics/eval/official-benchmarks/ifeval/transfer/run.mjs
```

The publisher, dataset revision, Apache 2.0 license and changes made to the original work are identified in the [IFEval source notes](../README.md), [license](../LICENSE) and [notice](../NOTICE).

The same frozen 321 inputs also support an independent word- and
sentence-count panel with `node libs/semantics/eval/official-benchmarks/ifeval/transfer/run.mjs --quantities`.
The matcher requires the scoped unit, integer threshold and exact
comparator. It recovered 5/37 word-count labels and 0/36 sentence-count
labels after rule freeze. The exact-only baseline had no bounded
comparator evidence. [Quantity result](quantity-result.json)
