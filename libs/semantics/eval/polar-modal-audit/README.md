# Defeasible polarity and modal questions

The experiment replays the exact 160 auxiliary-bearing interrogative goals classified as lacking an operator cue in the [demand audit](../next-demand-audit/README.md). The selector uses frozen cohort, turn, goal and native clause addresses. A1 contributes the explicit interrogative form, one declared auxiliary, the lexical predicate, and directly owned subject and complement wires. It also contributes any native negation. The SOP projection creates a defeasible question hypothesis, with no truth, action, answer or coreference field. Its positive premises make the hypothesis independent of the absence of a WH cue.

| Frozen cohort | Targets | Defeasible candidates | Candidates with modal force open | Also possible indirect requests | Blocked |
| --- | ---: | ---: | ---: | ---: | ---: |
| Natural dialogue | 130 | 114 | 77 | 50 | 16 |
| Official fixtures | 30 | 25 | 18 | 15 | 5 |
| **Total** | **160** | **139** | **95** | **65** | **21** |

The possible indirect request counts are a subset of the modal candidates. The other 44 hypotheses lack this modal warning and remain defeasible. Blocking witnesses include unresolved auxiliary stacks (4), an undeclared auxiliary marker (1), open subject custody (5), a shared complement (1), ambiguous dependent attachment (6), and coordinated arguments (6). A goal can cite more than one blocker.

Frozen examples distinguish the structures. At `fixed/memory-preferences/3`, clause `x0` contributes the declared do-support auxiliary and an owned nominal. At `fixed/introduction-story-and-math/5`, clause `x7` supplies both a modal candidate and possible indirect request. At `mtbench/105`, clause `x72` contains a marker in the auxiliary position for which the SOP catalog supplies no license. The [receipt](receipt.json) and `--cases` include direct A1 and goal references without original prompt text. Additional controls exercise negation custody, an unseen auxiliary authorized purely by a SOP declaration, an explicit operator, shared roles, and a chained auxiliary.

## Planning implications

Installed A3 already preserves all 160 questions as open information obligations. The isolated shadow rule can link the 139 new hypotheses to their original A3 obligations without changing the obligation or refinement. Installed A4 leaves all 160 pending. Its primary blockers are missing method (116), open dependent scope (28) and unresolved response target (16). No target emits a step. The experiment neither injects an unrecognized demand into production nor treats a typed polarity hypothesis as a matrix value demand.

Broad promotion to a determinate polar demand is unsupported by this panel. The A1 form and auxiliary support an advisory question hypothesis, while speaker intent and the proposition's truth remain open. The 65 addressee-modal cases particularly need competing request readings. A future operational method would require its own proposition, scope and verification contract. The shadow handoff experiment shows where the advisory reference could travel once that boundary is defined.

```sh
node --test libs/semantics/eval/polar-modal-audit/transfer.test.mjs
node libs/semantics/eval/polar-modal-audit/run.mjs | diff -u libs/semantics/eval/polar-modal-audit/receipt.json -
node libs/semantics/eval/polar-modal-audit/run.mjs --cases
```
