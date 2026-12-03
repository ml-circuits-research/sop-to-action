# Stage-local class analogy experiment

`projectClassHypotheses` accepts a native SOP circuit with one `sem.class_hypothesis_request` and its captured `kb.edge` witnesses. The request gives a resolved subject and source. The experiment takes those observations directly. It uses no text parser, lexical meaning, or runtime path from a native utterance to those features. The caller must already have captured the graph observations.

The [SOP policy](../../../../knowledge/stages/class-hypotheses/policy.sop) declares the source's instance-of predicate and a separate, licensed disjointness relation. Exploratory mode compares up to 16 distinct observed predicate/object pairs, excluding the declared type predicate. It uses the existing bounded SQLite reverse lookups to find peers that have a class edge. After retrieving up to 24 candidates ranked by shared pair count, it reads and checks their source-local outgoing profiles. Each contributing peer must share at least two distinct pairs and directly attest the proposed class. Each class needs two different supporting peers. They are distinct witnesses within one source, and can still be correlated.

The result keeps up to three typed `sem.class_hypothesis` wires in a closed advisory SOP circuit. SOP ranks them by supporting peer count, aggregate matched pairs, and class IRI. Each peer support wire cites the subject's anchors and the peer's matched pairs and class assertion. An already observed class is omitted. A captured disjointness edge excludes an incompatible candidate when the subject's other class is observed. Conflicting inferred candidates can coexist as hypotheses. Strict mode performs no peer retrieval and emits no class hypotheses. The advisory circuit introduces no `kb.edge` and has no canonical A2 or A3 admission path.

The experiment can suggest a known class IRI for a subject with the same graph observations as several known instances. It relies on exact normalized predicate/object identities. Connecting expressions such as “looks like a duck” and “quacks” to those graph observations, resolving the subject, interpreting metaphor, and learning a previously unknown class remain outside this projection. A class hypothesis also supplies no independent verification of the subject's class or the quality of the graph's source assertions.

## Replay

Run from the repository root.

```sh
node libs/semantics/eval/class-hypotheses/controlled.mjs > /tmp/class-controlled.json
cmp /tmp/class-controlled.json libs/semantics/eval/class-hypotheses/controlled-receipt.json
node libs/semantics/eval/class-hypotheses/pack.mjs --timings > /tmp/class-pack.json
cmp /tmp/class-pack.json libs/semantics/eval/class-hypotheses/pack-receipt.json
```

The ten controlled cases use an alternate SOP class predicate and evidence namespaces. They exercise removing an anchor, duplicate anchors, foreign input and peer evidence, removing one independent peer despite duplicate type assertions, source-qualified disjointness, simultaneous incompatible hypotheses, and suppression of observed classes. The checks reread the cited peer evidence, verify the advisory graph edges match the captured edges exactly, and replay the separate native A2 and A3 handoff.

The installed-pack replay uses the checked graph digest. For each declared evaluation class, it hashes a fixed prefix of up to 100 members and takes up to 12 with a bounded profile and at least two distinct non-type pairs. Nine classes produced 108 masked cases across people, film, books, organizations, businesses, settlements, rivers, roads, and taxa. The selected television class produced no eligible cases. The experiment excludes the queried subject from its own peers. Other replay subjects can remain visible as peers.

| Masked cohort | Cases | Recovered at 1 | Recovered in top 3 |
| --- | ---: | ---: | ---: |
| All | 108 | 56 | 59 |
| No other visible type | 89 | 48 | 51 |
| At least one other visible type | 19 | 8 | 8 |

The masked replay hides the selected class edges while leaving the rest of the graph capture visible. Nineteen cases retain another observed class, which the experiment uses to suppress repeated or explicitly contradictory suggestions. The observed class never enters peer matching. Of 88 emitted hypotheses, 59 match the withheld source class. Coverage varies by domain. All 12 people cases were recovered, while none of the 12 organization cases were recovered. The profile eligibility filters and sampled class list limit generalization.

The unmasked cohort samples nearby subjects with at least two non-type observations and no captured type edge in the source. It starts from a bounded prefix of reverse matches to a single observed pair from a known-positive example. This favors structurally related cases without requiring the multiple shared pairs that the experiment itself uses. The exploratory mode emitted 50 source-unverified hypotheses across 27 of 58 cases. Fourteen cases received several hypotheses. Missing type evidence in an incomplete source supplies no truth label for these suggestions.

| Panel | Exploratory reverse / profile reads | Strict p50 / p95 | Exploratory p50 / p95 |
| --- | ---: | ---: | ---: |
| Masked | 843 / 1,041 | 0.06 / 0.18 ms | 2.34 / 19.64 ms |
| Unmasked open | 405 / 309 | 0.04 / 0.12 ms | 1.76 / 9.46 ms |

The timings are from one local run. They cover class projection only, excluding pack validation, panel construction, feature capture, and the verification of emitted citations. Strict mode made zero graph reads in both panels. The replays reported zero new asserted edges.
