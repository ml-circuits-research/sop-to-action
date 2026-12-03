# Exact graph aliases as candidate A2 memory keys

The 108 frozen typed A2 circuits contain 193 licensed goal roots. Of those, 60 are explicit interrogative roots with a native predicate and 98 direct nominal ports. The experiment reads this existing A2 snapshot through the planning continuity fixture reader. It runs no formalizer, uses no original utterances, and makes no runtime changes.

| Pool | Turns | Question roots | Direct ports | Arm | Reads | Unique | Tied | Empty | Over label budget |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| ARC | 36 | 25 | 40 | Conservative | 1 | 0 | 0 | 0 | 1 |
| ARC | 36 | 25 | 40 | All ports | 4 | 1 | 0 | 0 | 3 |
| IFEval | 36 | 12 | 23 | Conservative | 0 | 0 | 0 | 0 | 0 |
| IFEval | 36 | 12 | 23 | All ports | 1 | 1 | 0 | 0 | 0 |
| MT-Bench | 36 | 23 | 35 | Conservative | 3 | 1 | 1 | 1 | 0 |
| MT-Bench | 36 | 23 | 35 | All ports | 4 | 1 | 1 | 1 | 1 |
| **Total** | **108** | **60** | **98** | **Conservative** | **4** | **1** | **1** | **1** | **1** |
| **Total** | **108** | **60** | **98** | **All ports** | **9** | **3** | **1** | **1** | **4** |

The broad arm found retained aliases in four turns, compared with two for the conservative arm. It issued five additional reads, three of which exceeded the ambiguity budget. No cohort goal exceeded the per-goal budget. This measures exact alias availability in one pack on one fixed cohort. Even a unique alias identifies one indexed match for the normalized key. Whether that match denotes the native mention, informs its goal, or improves a subsequent response remains unmeasured.

## Experimental rules

Both arms require an A2 interrogative hypothesis rooted in its own current native clause with a verb and no ellipsis marker. SOP joins each candidate to the exact outcome and the clause's subject or complement nominal. It excludes shared and cross-clause ports, structured nominal qualifiers, coordination, non-article dependents, declared wh forms or demand owners, and registered referential sites and pronouns. The conservative arm additionally requires an attested head that differs from its lowercase form. Casing is a screening heuristic and can admit an ordinary sentence-initial noun or miss a lowercase name.

Each goal can issue two key lookups. An overflowing goal issues none. The receiver applies the knowledge store's label normalization and exact alias lookup, restricting terms to the public Wikidata entity prefix. It requests three results to detect label overflow. Zero, one and two aliases yield empty, unique and tied outcomes. A third alias yields an over-budget receipt with no retained aliases. Projection carries only candidate provenance, disposition and bounded alias identifiers. No graph edges, answers or entity bindings are produced. Composite goals, qualified names, unlinked references, recall outside the exact index, and relevance are outside this experiment.

## Replay

From the `sop-to-action` directory with the installed browser SQLite pack and Node SQLite support:

```sh
node --test libs/semantics/eval/native-memory-proposals/proposal.test.mjs
node libs/semantics/eval/native-memory-proposals/run.mjs | diff -u libs/semantics/eval/native-memory-proposals/receipt.json -
```

The runner verifies both SHA-256 pins and checks each issued request against the original goal's native nominal port. The receipt contains aggregate counts. Synthetic typed controls cover positive extraction, generic homonyms, empty and overflowing lookups, wh and pronoun exclusion, moved/shared/detached and qualified nominals, and incomplete predicates. A defensive synthetic multi-port case exercises per-goal overflow independent of how often the native schema can represent it.
