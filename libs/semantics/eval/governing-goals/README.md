# Governing semantic goals evaluation

Run `node libs/semantics/eval/governing-goals/run.mjs` from the repository root. The runner checks controlled interventions and replays the checksummed 631-conversation pack through the named `evidence-first` profile and the opt-in governing-clause interpreter on the same reader wires. It runs the earlier sentence-scoped interpreter on participating turns solely to measure overlap.

A participating turn admits a governing request. Roots are compared by original reader clause and syntactic form, independent of each experiment's output type and generated ID. An additional root has no matching canonical root. Displacement counts canonical roots absent from the governing result on participating turns. A newly covered turn has an additional root and zero canonical roots. Scoped overlap measures additional roots also produced by the earlier experiment, plus participating turns on which the older experiment produced any root. The canonical and experimental root counts describe these runs independently.

Controlled cases check the identity of a governing imperative or interrogative, source-order alignment when reader wire order changes, competing acts, missing or reversed links, ambiguous attachment, quoted material, fenced material, a typed passage, and reported speech. The replay rechecks the appended schema, preservation of reader wires, one original user turn, the goal's full reference closure, original clause and span references, exact source text, and the directed dependency tree. Dependents retain the unclassified role. The subordinate-span denominator consists of original lexical spans owned by the dependency relation or by syntax reachable from a dependent clause. The traced count includes those present in the goal slice. This measures explicit lexical trace coverage, while the original input remains available and unchanged.

Optionally pass `--private-evidence` to produce an owner-only blind packet and separate key under `.cache/governing-goals/` after a clean replay. Screening excludes identifying patterns, sensitive terms, first-person disclosures, interior capitalization, and all but short, plain single-line excerpts. The packet samples up to six newly added roots from distinct conversations and assigns canonical and governing variants to A/B independently of the ranking. The aggregate report avoids source text, case identities, and exception values.

## Frozen replay findings

| Population | Turns | Canonical roots | Additional governing roots | Newly covered turns |
| --- | ---: | ---: | ---: | ---: |
| Fixed | 340 | 72 | 3 | 3 |
| External | 1,018 | 142 | 16 | 16 |
| Combined | 1,358 | 214 | 19 | 19 |

The 19 roots comprise 11 imperative and eight interrogative governing clauses. They carry 21 unclassified dependents. Their goal slices directly trace 28 of 79 subordinate-associated lexical spans. There were zero canonical displacements, zero turns shared with the sentence-scoped experiment, and zero mechanical failures. Across both experiments, each measured gain comes from a distinct turn set in this replay. The tests establish provenance and coverage, and the blinded judgments assess semantic fidelity on the screened sample. [Aggregate receipt](receipt.json)

The privacy screen admitted four changed turns from distinct conversations. The packet covers two imperatives and two interrogatives. Its screened sample is suitable for identifying fidelity gaps on changed turns. It cannot estimate precision or recall across the replay.

## Independent fidelity review

Sol preferred the governing variant on all four screened excerpts. The reviewer rated each governing interpretation partial and each canonical interpretation inadequate. The governing variant identified a desired change, a computation, an information-seeking question, and a yes/no question. It underspecified the actor and comparative quality in the first case, and left out the optimization objective, restrictions, and application context in the computation. The questions omitted the threshold target and qualifier meaning in one case, and the quantifier, location, and subtype in the other. Every reviewed interpretation fell short of an adequate reading. [Scrubbed judgments](review-sol.json)
