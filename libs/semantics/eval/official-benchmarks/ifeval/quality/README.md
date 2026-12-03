# IFEval native constraint-preservation panel

This panel checks whether native semantic evidence preserves two specific
official IFEval requirements. A candidate can link independent siblings in an
unresolved group or belong to a single existing native goal. Owned candidates
cover an inline production constraint, a separately evidenced response property,
or an explicit conjunct of a coordinated goal. The scorer verifies these
relationships before matching a candidate's dimension, value, and exact amount.
A hit records a candidate reading and leaves answer compliance and resolved
scope open.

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

| Official requirement | Labelled prompts | With licensed goals | With matching feature |
| --- | ---: | ---: | ---: |
| JSON format | 10 | 10 | 8 |
| Exact paragraph count | 9 | 8 | 3 |
| Total | 19 | 18 | 11 |

The code now records six sibling hits and five owned hits. The original
sibling-only implementation recorded zero hits. The same 220 native fixtures
and 19 labels serve both measurements. [Expanded receipt](receipt-expanded.json) · [Original receipt](receipt.json)

Two of the other 201 cases currently have candidates. Their native evidence
explicitly describes a three-section structure and a four-paragraph structure,
respectively. The panel's annotations cover only two selected tags, so these
unlabelled outcomes are outside its pass/fail counts. The panel gives no full
IFEval or answer score.

The native producer may be absent or unresolved in the stored parse. A format
attached only to a topic and a count of sections, stanzas, or parts can remain
outside this panel because neither supplies the requisite output-format or
paragraph evidence. The evaluator preserves this distinction instead of
recovering an official label from the prompt.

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

## Word and sentence quantities

Run `node libs/semantics/eval/official-benchmarks/ifeval/quality/run.mjs --quantities`
to evaluate the same 220 inputs against separate `number_words` and
`number_sentences` labels. Each hit requires the matching unit, threshold,
and comparator. The scorer reports each tag and comparator separately.
It preserves exact thresholds and strict versus inclusive bounds even
when two differently expressed constraints would have similar effects.

| Cohort | Feature | Inclusive lower bound | Exclusive upper bound | Total |
| --- | --- | ---: | ---: | ---: |
| Development, 220 turns | Word count | 1/10 | 0/5 | 1/15 |
| Development, 220 turns | Sentence count | 2/9 | 0/7 | 2/16 |
| Frozen transfer, 321 turns | Word count | 4/24 | 1/13 | 5/37 |
| Frozen transfer, 321 turns | Sentence count | 0/15 | 0/21 | 0/36 |

These annotation packs contain inclusive lower and exclusive upper bounds.
The earlier projection represented exact quantities, so it had no bounded
comparator candidate to match these instances. The earlier JSON and exact
paragraph audits remain distinct. Transfer ran after the rules were frozen.
A hit measures preservation of the stated quantity in a scoped candidate.
It records neither answer compliance nor precision across unlabeled cases.
[Development receipt](receipt-quantities.json) · [Transfer receipt](../transfer/quantity-result.json)

Regenerate the isolated label packs with
`node libs/semantics/eval/official-benchmarks/ifeval/quality/prepare-quantity-labels.mjs`
after preparing the pinned inputs for both cohorts. Neither label pack
changes any input circuit, previous label pack or receipt. For the frozen
321-input cohort, run
`node libs/semantics/eval/official-benchmarks/ifeval/transfer/run.mjs --quantities`.
