# Unlicensed semantic goals

Run from the repository root.

```sh
node libs/semantics/eval/unlicensed-goals/run.mjs
node libs/semantics/eval/unlicensed-goals/run.mjs --private-evidence
```

The runner replays the checksummed natural-dialogue pack through `createDialogueSemantics` with the original conversation order, saved BrainVSS readings and attributed historical replies. It calls `interpretLegacySemanticGoals` with `strategy: 'evidence-first'` on each committed user circuit. The null knowledge store matches the portable interpretation replay. The runner checks outcome scope, preserved semantic input, the absence of projected planning or execution wires, and exact source slices for measured passages and verb spans. The projection digest binds every replayed turn to its canonical output and matches the default digest in the [interpretation receipt](../interpret-goals/receipt.json).

| Replay population | Conversations | Turns | Missing syntax | Goal hypotheses | No licensed goal |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixed benchmark | 27 | 340 | 0 | 72 | 268 |
| WildBench | 10 | 16 | 0 | 0 | 16 |
| WildChat | 594 | 1,002 | 24 | 142 | 836 |
| Combined | 631 | 1,358 | 24 | 214 | 1,120 |

The [aggregate receipt](receipt.json) records counts by pool and cross-tabulates clause topology, source observations and verb evidence. The measurements below describe the 1,120 abstentions. An incoming relation targets a clause via `syntax.relation.to`. Clause coordination means the clause appears in a `syntax.coordination.conjunct` slot. A linked clause has either structure. This is a graph observation, and a coordinated clause can still govern a request. The receipt counts clause forms per turn and governance per clause, so a turn can contribute to several form totals.

| Clause shape | Turns |
| --- | ---: |
| One clause, unlinked | 239 |
| Multiple clauses, all unlinked | 131 |
| Multiple clauses, both linked and unlinked | 640 |
| Multiple clauses, all linked | 110 |

The source scan verifies a clause's current verb span against its exact source offsets and checks its spelling against the saved clause verb. The scan limits those spans and surface openings to the prefix before any verified supplied passage. Text without a verified passage can still contain quotation, examples or pasted content. Imperative and interrogative forms are parser labels. No intent follows from a parser label, an incoming link or its absence, or a visible question mark.

| First matching surface observation | Turns |
| --- | ---: |
| Exact verb on an unlinked imperative or interrogative | 690 |
| Exact verb on a linked imperative or interrogative | 122 |
| Polite, second-person modal, wh, or first-person desire opening | 70 |
| Question mark | 33 |
| None of these cues | 205 |

There are 1,032 turns with at least one exact clause verb outside a verified payload, including 856 with one on an unlinked clause. Of the abstentions, 589 are follow-ups, 70 carry an earlier typed topic, and nine have a verified current passage. An earlier typed message or topic is availability evidence. Resolving a current request would still require a licensed link to the relevant antecedent.

The command and question projection rules both require a sole clause and exclude an incoming syntax relation. The 881 multi-clause abstentions therefore fall outside both scopes. In 570 of those turns, an unlinked imperative or interrogative has an exact current verb span. The same observation holds for 120 single-clause turns. Multi-clause applicability is worth testing through source-grounded governing-clause selection. The measurements show how often source-bound syntax survives, while independent intent judgments are needed to assess whether a bounded request can be isolated.

The optional private packet selects 12 short excerpts from distinct conversations via a versioned deterministic hash over conversation key and turn number. It takes two from each of six surface strata. Screening extends the command-candidates exclusions for apparent names, identifying values and sensitive text, and uses an English function-word check. The packet presents excerpts before structural observations and omits replay identities, stratum labels, outcome status, typed literal contents and other turns. A separate local screen checks the selected excerpts before review. The cache directory is ignored and owner-only, with owner-only packet permissions. The aggregate receipt records the packet and held stratum-key hashes and the pool sizes. The public files omit excerpts and source identifiers. The purposive packet supports qualitative error analysis. Its proportions cannot estimate intent or missed-goal prevalence in the full replay.

## Independent intent review

Sol judged ten excerpts to contain a current request and two to describe completed or speaker-owned work. One of the two could pragmatically ask to pause. Among the requests, a revision left its target uncertain, a causal question left its entity ambiguous, and a question with accompanying options left a possible separate request unresolved. [Scrubbed judgments](review-sol.json)

Several excerpts contained one governing act alongside coordinated arguments, framing, an embedded question, or a dependent constraint. These cases motivate retaining one evidenced request with its argument and constraint structure even when the turn has multiple clauses. Other cases need support for elliptical or noncanonical questions or earlier context. After decoding the held key, the no-measured-anchor pair and the linked-direct-form-only pair each contained one request and one turn without a clear request. The other four pairs contained requests. Clause form and source cues can guide sampling and candidate discovery while leaving the intent decision open. The sample is stratified by visible cues and has no sampling weights, so the judgments describe these excerpts only.

## Opening bindings with unresolved remainder

```sh
node libs/semantics/eval/unlicensed-goals/run.mjs --opening-bindings
node libs/semantics/eval/unlicensed-goals/run.mjs --opening-bindings --private-evidence
```

This diagnostic checks each canonical abstention for one source-initial binding. It validates the original reader alignment, excludes quoted and recognized supplied material, and requires an opening witness owned by an ungoverned, uncoordinated matrix clause. An imperative needs its own initial verb and no subject, auxiliary, negation, ellipsis or discourse marker. An interrogative needs a question mark at the first hard punctuation boundary. The existing wh and polar target rules run over lexical spans before that boundary with a diagnostic scope seed. A second-person modal keeps the question/request ambiguity. An attached clause, fragment, noun list or another imperative may remain unresolved. The experiment emits aggregate observations only.

| Opening binding | Turns |
| --- | ---: |
| Imperative | 188 |
| Wh question | 73 |
| Polar question | 39 |
| Second-person modal | 12 |
| **Total** | **312** |

The 312 turns include 233 WildChat, one WildBench and 78 fixed benchmark turns. There are 268 turns with additional clauses, including 98 with another imperative or interrogative parser label. The governing experiment projects the same opening on 19 turns and the scoped experiment on six. Neither experiment projects a goal on 287 of the measured turns. Two turns outside the opening criterion receive an earlier experimental goal. [Aggregate receipt](opening-bindings.json)

A bounded partial interpretation can retain the exact opening clause and verb, and the independently grounded question target when present. It should preserve the full original turn and mark remaining clauses and uncovered source as unresolved. A polar binding asks about a proposition and a modal binding can leave communicative intent open. Neither licenses a separate request from an embedded or later imperative label. Even a single-clause reading can omit essential detail or leave argument roles unlicensed. These counts measure source-bound opportunities, with no estimate of goal accuracy or execution readiness.

The owner-only spot check sampled six exposed openings and five withheld controls from distinct conversations. All six exposed examples supported the broad act. Each also carried a more specific object, condition, audience or requested detail that the opening alone did not establish. Four withheld controls contained a plausible request despite initial framing, elliptical syntax or a backward reference. The fifth reported completed work. This local, purposive check identifies fidelity limits and counterexamples to treating abstention as absence of a request. It cannot estimate error rates. The receipt records hashes for the screened packet and the separate selection key.
