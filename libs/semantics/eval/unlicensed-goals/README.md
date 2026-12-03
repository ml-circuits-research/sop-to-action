# Unlicensed semantic goals

Run from the repository root.

```sh
node libs/semantics/eval/unlicensed-goals/run.mjs
node libs/semantics/eval/unlicensed-goals/run.mjs --private-evidence
```

The runner replays the checksummed natural-dialogue pack through `createDialogueSemantics` with the original conversation order, saved BrainVSS readings and attributed historical replies. It calls the default `interpretSemanticGoals` on each committed user circuit. The null knowledge store matches the portable interpretation replay. The runner checks outcome scope, preserved semantic input, the absence of projected planning or execution wires, and exact source slices for measured passages and verb spans. The projection digest binds every replayed turn to its canonical output and matches the default digest in the [interpretation receipt](../interpret-goals/receipt.json).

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
