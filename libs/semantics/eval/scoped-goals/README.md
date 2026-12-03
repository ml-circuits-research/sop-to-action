# Scoped semantic goals evaluation

Run `node libs/semantics/eval/scoped-goals/run.mjs` from the repository root. The runner first checks authored interventions, then replays the frozen semantic-evaluation pack with the named `evidence-first` profile and the opt-in scoped interpretation of the same wire bundle. The parser and dialogue histories come from the existing portable pack.

The interventions check a command and a question in both source orders, a fact retained as unresolved beside a command, quoted and reported clauses, competing clause owners, and repeated argument text with distinct and shared syntax addresses. They specify the expected source clause for each root. The mixed pair also checks that each independent goal retains its own argument and relation evidence.

The replay independently checks original input preservation, exact source intervals and lexical spans, original clause bindings, complete reference closure, and sibling isolation. `additionalRoots` counts original clause and candidate-kind pairs that appear only in the scoped result. `displacedCanonicalRoots` counts canonical pairs missing on turns where the scoped interpreter participates. `newlyCoveredTurns` counts turns with an added scoped root and zero canonical roots. Unsupported turns contribute canonical roots and leave the hypothetical canonical-plus-scoped inventory unchanged. Capture-cohort membership can overlap, so those rows are independent views of the deduplicated replay. Pool figures partition the replay.

The report includes counts and digests. Frozen source text, parser payloads, and exception details stay out of the report. A lower mechanical failure count alone cannot establish semantic fidelity on changed turns.

## Frozen replay findings

The named `evidence-first` profile produced 214 roots across 1,358 turns in 631 conversations. The scoped experiment contributed 14 distinct roots on eight previously uncovered turns. Six turns produced two roots each, and two retained an unresolved sibling alongside one root. The replay found zero canonical displacements and zero mechanical failures. All eight changes were in the 340-turn fixed pool. The 1,018 external WildBench and WildChat turns produced no scoped roots. [Aggregate receipt](receipt.json)

## Blinded review packet

`node libs/semantics/eval/scoped-goals/run.mjs --private-evidence` optionally writes a local review packet and separate answer key under `.cache/scoped-goals/` after the gates pass. It screens changed turns for short single-line excerpts, identifying patterns, sensitive terms, and interior capitalization. It ranks eligible turns deterministically, limits the packet to one entry per conversation, and assigns variants to A/B independently of ranking. The final screen admitted four changed turns and selected two from distinct fixed conversations. This small, screened sample is suitable for inspecting errors on the observed changes. External transfer and missed goals require separate evidence.

Sol rated both scoped interpretations partial and both canonical interpretations inadequate, and preferred the scoped variant in both pairs. One case shows that a sentence boundary can separate a question from one of its constraints. The projection introduced an independent command root for that constraint and underspecified the causal relation. In the other case, the projection retained a yes/no question while dropping its action and qualifiers and leaving an acknowledgment unrecognized. Both cases count as mechanical coverage gains. One includes an extra root that the reviewer judged dependent. [Scrubbed judgments](review-sol.json)
