# Native A2 relational hints

`projectNativeSemanticTurn(syntax, { knowledgeStore, relationalHintMode })` accepts `mode.strict` or `mode.exploratory`. The native session factory accepts the same option. Exploratory mode retrieves candidate peers from the SQLite graph. An explicit panel of up to 16 peer IRIs can be passed as `relationalHintPeers`, including an empty array to skip peer retrieval. With a store that lacks the indexed peer operation, exploratory mode needs an explicit panel. Omitting the mode uses the ordinary A2 path. When the mode is present, `relationHints.circuit` extends the A2 wires with the selected mode, policy, and any `sem.native_relation_hint` wires. The canonical `circuit` remains the A2→A3 handoff.

The [routing rule](../../../../knowledge/stages/native-relation-hints/routes.sop) requires `hypothetical_analogy`, an open native property assessment, and an exact lookup receipt of `no_edge` for a resolved subject. Strict mode makes no profile or candidate reads. The earlier [VSA study](../../../knowledge/eval/relational-vsa/README.md) evaluated a separate strictly calibrated `verification_priority` mode. The A2 experiment uses source-local symbolic similarity and measures evidence routing. Class inference and reply quality remain unmeasured.

## Indexed candidate selection

The [SOP policy](../../../../knowledge/stages/native-relation-hints/policy.sop) uses the native property scope's source. It selects up to 16 distinct predicate/object anchors from the subject's bounded outgoing profile, in ascending predicate/object order, skipping the requested predicate. For each anchor, SQLite reads the first 128 rows in the matching `edge_in(o,p)` range. It keeps only same-source peers with a same-source edge for the requested predicate, checked against the first 128 rows of `edge_out(s,p)`. The query plan uses both indexes for range searches and deduplicates only the bounded reverse result. Filtering after the prefix bound avoids a full traversal of popular anchors, such as the largest installed reverse range of 44,806 rows. The prefix can omit relevant peers.

SOP ranks candidates by count of shared anchors and then peer IRI. A2 rereads up to 16 peer profiles and computes Jaccard similarity between their outgoing predicate sets and the subject's. The comparison excludes the requested predicate from the peer profile. Over-budget profiles abstain. The three highest-scoring hints per route at or above 0.5 survive, with peer IRI breaking ties. The cap shrinks the advisory circuit after scoring, leaving profile and reverse read counts unchanged. Each hint links to its native goal and lookup receipt and cites the sampled source records. Its schema has no object or truth field.

## Frozen replays

From the repository root:

```sh
node libs/semantics/eval/native-relation-hints/run.mjs > /tmp/native-relation-hints.json
cmp /tmp/native-relation-hints.json libs/semantics/eval/native-relation-hints/receipt.json
node libs/semantics/eval/native-relation-hints/pack.mjs --timings > /tmp/native-relation-hint-pack.json
cmp /tmp/native-relation-hint-pack.json libs/semantics/eval/native-relation-hints/pack-receipt.json
```

| Panel | Subjects with a hint | Exploratory hints | Verified hints | Extra profile reads | Extra reverse reads |
| --- | ---: | ---: | ---: | ---: | ---: |
| Controlled fixtures with explicit peers | 6/14 | 6 | 5 | 20 | 0 |
| Installed pack, masked positive | 34/47 admitted | 87 | 87 | 574 | 383 |
| Installed pack, unmasked positive | 0/47 admitted | 0 | 0 | 0 | 0 |
| Installed pack, unmasked open | 22/48 admitted | 46 | 0 | 403 | 313 |

The controlled fixtures cover six properties, including a catalog-indexed occupation predicate. They test exact evidence, alias and scope abstention, profile overflow, removal of the peer's required edge, and source isolation. One of the six hints names a predicate absent from the fixture. A separate SQLite regression checks that foreign-source rows can consume the raw prefix budget and that both the anchor and target predicate must come from the requested source.

The pack replay checks both the installed pack and graph source digests. For each of seven curated properties, it takes the first 384 known-positive subject IRIs in lexical order, orders this prefix by seeded SHA-256, skips 16 entries to preserve the previous replay split, then takes up to eight uniquely resolvable labeled subjects. It runs each of the 48 resulting subjects twice, first masking all edges for the requested property of that subject and then keeping the input graph intact. One title fails native scope admission. The masked arm recovers the requested predicate for 34 of 47 admitted subjects, up from 27 under the earlier fixed peer panels. Its held-out precision at one is 34/34 among cases with a hint. Every target was known to have that property and each question already names it, so this score measures verification in a positive-only cohort. It gives no live precision estimate.

The unmasked open panel uses a separate seeded sample. It follows direct graph type edges from the first 32 ranked known-positive subjects per property and samples structurally related, uniquely resolvable subjects that lack the requested property in the installed graph. Type is used only to construct this evaluation cohort. The 48 subjects yielded 46 source-unverified hints across 22 cases. These hints may be correct in the world. The pack supplies no verifying edge. Without the three-hint cap, automatic retrieval produced 261 masked and 168 unverified live hints for the same 34 and 22 subjects. The cap keeps 87 and 46 respectively.

One local run measured end-to-end native A2 projection latency, excluding pack hashing, sample selection, and A3 checks. Timings are written separately from the deterministic receipt.

| Panel | Strict p50 / p95 | Exploratory p50 / p95 |
| --- | ---: | ---: |
| Masked positive | 3.12 / 6.17 ms | 8.26 / 14.43 ms |
| Unmasked positive | 3.05 / 4.60 ms | 2.98 / 4.77 ms |
| Unmasked open | 2.99 / 4.67 ms | 5.93 / 11.52 ms |

Strict emitted no hints in any panel. All 158 paired runs preserved the canonical A2 and A3 circuits, and the advisory circuits added zero asserted edges.
