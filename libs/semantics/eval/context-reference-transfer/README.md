# Contextual reference ranking transfer panel

Run from the repository root.

```sh
node libs/semantics/eval/context-reference-transfer/run.mjs
```

The comparison verifies the frozen SHA-256 in `inputs.sha256`, executes `syntax_to_semantics` twice on each identical circuit, and checks that the regular output wires remain identical. The candidate run explicitly enables `referenceRankingStrategies`. If no ranking policy is supplied in the input, that run must also emit zero ranking or decision wires. Both runs use their standard stage defaults and schema validation.

The 45 inputs were frozen before the first execution of the ranking strategy. They include 25 unchanged saved fixtures with existing expected outputs and 20 generated interventions derived from seven of those fixture structures. The saved fixtures test the preserved behavior and policy-free run. The generated cases provide the active-policy coverage and handwritten expected outcomes. They cover possessive subjects and complements, prepositional objects, current-turn and retained focus competition, adjacent and explicit nonadjacent focus, multiple competitors, quoted, reported and embedded scope, policy reversal and conflict, missing policy rows, same-origin and cross-origin ties, and two offset forgeries. `freeze.mjs` records the derivation and creates the manifest and digest in a fresh directory with its original relative layout. The checked-in manifest is the input to the comparison.

The gate verifies quiescence, the 25 saved expected patterns, and the handwritten candidate inventories. It checks the retained candidate set, raw ambiguity, site, turn, mention and span links, candidate licenses, current-turn antecedent anchors, focus availability, rank authority, and selection or abstention. For intentionally forged offsets the raw legacy candidate remains visible, while the ranker must withhold a rank from the affected evidence and abstain. The test checks literal character ranges in the request and does not infer antecedent identity from the sentence. A selected candidate remains a policy-backed assumption.

Observed result for the frozen panel was 45/45, with all legacy outputs preserved. The opt-in run produced seven assumptions, five ties, one policy conflict, one partial-policy abstention, and two evidence conflicts. The remaining 29 cases produced no ranking decision. This is semantic circuit evidence from authored fixtures and interventions. It does not measure upstream syntax extraction, downstream execution or reference accuracy on naturally occurring conversation.

Use `--baseline-only` to run the baseline gate alone. Use `--packet` to emit a single eight-case A/B packet with the raw wires and common provenance for independent review. The packet is emitted only after all symbolic checks pass. The saved eight-case packet is `review-packet.json`, with its SHA-256 in `review-packet.sha256`. All review samples are generated interventions.

An independent Sol reviewer compared both outputs for eight generated interventions. The candidate output was approved on six and rejected on two. It was preferred in five pairs, the reference was preferred twice, and one pair tied. In both rejected assumptions, a formally valid origin preference overrode stronger evidence about the requested relation. A previous country is a poor possessor for a crate's lid, and a crane is a poor subject for a request about its capital. The origin ranking remains opt-in. [Judgments by case and alternative](review-sol.json)
