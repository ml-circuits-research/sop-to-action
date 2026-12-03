# IFEval native constraint-preservation panel

This panel checks whether native semantic evidence preserves two specific
official IFEval requirements. A scoped response-constraint candidate must
cite a source root and one or more other roots in the current unresolved
goal group. A hit matches the feature's dimension, value, and exact amount
where applicable. It records a candidate reading rather than answer
compliance or a resolved scope.

Run from the repository root:

```sh
node libs/semantics/eval/official-benchmarks/ifeval/quality/run.mjs
```

The scorer reads and interprets all 220 native A2 fixtures before it opens
the offline label pack. Current input consists of saved native syntax and an
ID-only typed speaker record. The scorer joins each label by official case ID
and exact prompt SHA-256. It verifies the capture-v2 fixture digest against the
[A2 receipt](../receipt.json). Labels and original prompts never enter native
interpretation or the Markdown fixtures.

| Official requirement | Labelled prompts | With licensed goal hypotheses | With any scoped constraint | With matching feature |
| --- | ---: | ---: | ---: | ---: |
| JSON format | 10 | 9 | 0 | 0 |
| Exact paragraph count | 9 | 7 | 0 | 0 |
| Total | 19 | 16 | 0 | 0 |

The other 201 turns have no labels in this panel. They produced zero scoped
constraint candidates on this run. Possible false positives outside the
annotated features remain unscored. The result measures two constraint types
in the selected native subset and gives no full IFEval or answer score. [Panel receipt](receipt.json)

## Label provenance

The [labels](labels.json) contain only official IDs, prompt hashes, and the
expected native feature. `detectable_format:json_format` maps to
`format=json` with no amount. `length_constraints:number_paragraphs` maps to
`exact_quantity=paragraph` with the official `num_paragraphs` amount.
No prose labeling, reference responses, or model outputs are involved.

To regenerate labels, first prepare the pinned IFEval inputs, then run:

```sh
node libs/semantics/eval/official-benchmarks/ifeval/prepare.mjs
node libs/semantics/eval/official-benchmarks/ifeval/quality/prepare-labels.mjs
```

The label preparer verifies both private cache digests. The source is the
official Google IFEval release, revision
`966cd89545d6b6acfd7638bc708b98261ca58e84`, under Apache-2.0. [Pinned source and selection provenance](../README.md)
