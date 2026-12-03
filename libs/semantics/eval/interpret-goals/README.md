# Unified interpretation replay

Run from the repository root.

```sh
node libs/semantics/eval/interpret-goals/run.mjs
node libs/semantics/eval/interpret-goals/run.mjs --timing
```

Each portable conversation advances through its saved readings and attributed replies in `createDialogueSemantics`. The `baseline` and `evidence-first` strategies receive the same committed semantic circuit. The historical receipt labels `evidence-first` as `default`. The runner checks preservation of every input wire, the outcome and source references, and the transitive reference closure of each goal slice. The comparison treats grouping provenance and generated root addresses separately from evidence about the request. Mechanical failures are reported by turn ordinal and phase. The runner completes the available replay before returning exit status 1 if any check failed.

| Strategy | Missing syntax | No licensed goal | Goal hypotheses | Command roots | Question roots | Command goals with context |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 24 | 1,120 | 214 | 117 | 97 | 0 |
| Evidence-first | 24 | 1,120 | 214 | 117 | 97 | 0 |

The 631 conversations contained 1,358 turns. Both strategies passed all reference-closure checks and projected zero planning or execution wires. Evidence-first added grouping provenance to 117 command goal roots. No request-evidence differences appeared between the strategies on this replay. These results measure exposure and mechanical behavior, including the absence of context enrichments in the replay. They leave natural goal recall and semantic fidelity unscored. [Aggregate receipt](receipt.json)

The optional timing flag sums process CPU time around the two projection calls. It excludes dialogue commits, comparison and verification. The strategies run in fixed order in the same process, so timing is descriptive.
