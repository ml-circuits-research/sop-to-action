# Native A2 relational hints

`projectNativeSemanticTurn(syntax, { knowledgeStore, relationalHintMode, relationalHintPeers })` accepts `mode.strict` or `mode.exploratory`. The native session factory accepts the same options and reuses them for each turn. The caller supplies up to 16 peer entity IRIs. Omitting the flag uses the ordinary A2 path. When the flag is present, `relationHints.circuit` extends the A2 wires with the selected mode, policy and any `sem.native_relation_hint` wires. The result exposes those hints directly in `relationHints.hints`. The canonical `circuit` remains the A2→A3 handoff.

The [routing rule](../../../../knowledge/stages/native-relation-hints/routes.sop) runs the analogical projection for `hypothetical_analogy` and requires an open assessment, a native property scope, and a resolved subject with an exact lookup receipt of `no_edge`. Strict mode serves as the baseline with no analogical projection. It uses the same exact lookup as exploratory mode. The earlier [VSA retrieval study](../../../knowledge/eval/relational-vsa/README.md) separately measured a strict `verification_priority` arm. This A2 experiment uses neither that arm's calibrations nor its pinned graph.

Peers are processed against the request's graph source. A candidate peer must have a source edge for the requested predicate. The operation removes that predicate from the peer profile, compares the two sets of outgoing predicates with Jaccard similarity, and emits a hint at or above 0.5. The [SOP policy](../../../../knowledge/stages/native-relation-hints/policy.sop) caps routes, peers, and profile edges. Over-budget profiles abstain. The projection caches repeated profile reads within a turn. A hint links to its native goal and negative lookup receipt, cites the sampled input and peer source records, and carries the similarity score. Its schema supplies no object or truth field. A3 continues to require the canonical exact evidence. The bounded predicate sets implement symbolic similarity. This experiment leaves class inference and discourse or reply quality unmeasured.

## Frozen replays

From the repository root:

```sh
node libs/semantics/eval/native-relation-hints/run.mjs > /tmp/native-relation-hints.json
cmp /tmp/native-relation-hints.json libs/semantics/eval/native-relation-hints/receipt.json
node libs/semantics/eval/native-relation-hints/pack.mjs > /tmp/native-relation-hint-pack.json
cmp /tmp/native-relation-hint-pack.json libs/semantics/eval/native-relation-hints/pack-receipt.json
```

| Panel | Strict hints | Exploratory hints | Masked predicates recovered per subject | Extra exploratory profile reads |
| --- | ---: | ---: | ---: | ---: |
| 14 controlled fixture cases | 0 | 6 | 5/10 | 20 |
| 48 installed-pack cases | 0 | 101 | 27/48 | 671 |

The controlled panel uses synthetic graph edges across six licensed properties. It includes a catalog-indexed occupation predicate, scope and alias abstention, exact evidence, an oversized profile, a removed peer target and foreign source evidence. One of six exploratory hints suggests a predicate absent from the fixture. The fixtures exercise correctness and data-only transfer. They give no population estimate.

The installed-pack panel verifies the published browser pack digest and records the graph release digest. For each curated property it takes the first 384 subject IRIs with a captured edge in lexical order and orders that prefix by seeded SHA-256. The first 16 subjects form a disjoint peer panel within each property. The next eight eligible, uniquely resolvable labeled subjects form its test panel. The replay hides all exact target edges in both narrow and profile reads for each test subject. One sampled subject has no admitted relation scope for its native reading, so the eligible result is 27/47. The 101 hints count separate peer witnesses for those 27 subjects. The prefix and known-positive selection limit coverage. This panel measures retrieval under masking and cannot estimate the rate of spurious live hints. Peer selection is fixed independently of profile similarity. It does not evaluate a nearest-neighbor index.

Every comparison checks equality of the canonical A2 circuits and their A3 continuations, and compares the advisory graph edges with the exact observed edges. The controlled panel also checks repeatability, native goal and receipt ownership, and exact source identifiers. Both replays found zero canonical changes, extra strict profile reads or unsupported asserted edges.
