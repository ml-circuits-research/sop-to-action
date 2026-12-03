# Goal-directed reference evidence

Run from the repository root with the checked-in portable knowledge pack.

```sh
node libs/semantics/experiments/relation-evidence/run.mjs
node libs/semantics/experiments/relation-evidence/run.mjs --sop
node --test libs/semantics/experiments/relation-evidence/probe.test.mjs
```

The replay reads eight frozen semantic circuits derived from the [context reference transfer panel](../../eval/context-reference-transfer/README.md). The input manifest SHA-256 is `b89f38606ee007e31debd78d1ca3339ed8e69edff3b13355bbee26b64e421855`. The frozen circuits retain the actual stage-produced candidate set, licenses, provenance, and existing origin-ranking decision. The freeze script adds the literal owned property-head span because the earlier fixtures only tracked the pronoun span. It also marks the question-term substitutions and the Sweden-for-Spain intervention. The source templates are `new-prepositional-mixed-competition`, `reordered-focus-competition`, and `reversed-precedence`. The replay takes those circuits as input without calling the language reader, stage pipeline, or chat. The origin decision and new relation result both see the same candidates and origin preferences.

SOP licenses two types of copular question, such as “What is its capital?” and “What is the capital of it?” The property term comes from the owned nominal head and is checked against the question text. A lexicon row authorizes an outgoing predicate, namespace, and source release. The demand yields one bounded indexed request per owned candidate. The rewriter checks evidence against the resolved subject, exact predicate and authorized release, then records a provisional assumption if exactly one candidate has positive support. Constraints such as `forbid=Lisbon` are supplied as object IRIs in typed SOP. The experiment neither extracts them from natural language nor supplies them to the ranking baseline as a ranking feature.

| Case | Origin rank | Relation result | Candidates | Lookups | Materialized edges | Hard exclusions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Portugal / crane, capital | Crane | Portugal | 2 | 2 | 1 | 0 |
| Same pair, currency | Crane | Portugal | 2 | 2 | 2 | 0 |
| Same pair, official language | Crane | Portugal | 2 | 2 | 2 | 0 |
| Same pair, motto | Crane | No positive support | 2 | 2 | 0 | 0 |
| Portugal / Sweden, capital | Tie | Tie | 2 | 2 | 2 | 0 |
| Identical capital circuit, forbid Lisbon | Tie | Sweden | 2 | 2 | 2 | 1 |
| Identical capital circuit, forbid Stockholm | Tie | Portugal | 2 | 2 | 2 | 1 |
| Same pair, currency, require Swedish krona | Tie | Sweden | 2 | 2 | 3 | 0 |
| Identical capital circuit, require and forbid Lisbon | Tie | Constraint conflict | 2 | 0 | 0 | 0 |
| Portugal / Spain, capital | Tie | Ambiguous label | 2 | 2 | 1 | 0 |
| Portugal / crane, capital, absent store | Crane | Store unavailable | 2 | 2 | 0 | 0 |
| Portugal / crate, declarative lid | Portugal | Unlicensed role | 2 | 0 | 0 | 0 |
| **Total** | | | **24** | **20** | **15** | **2** |

In the capital reversal, both materialized edges and both candidate wires are identical. The exclusion proof cites the matching forbidden edge, so the operation removes one alternative from the feasible set while retaining its original candidate wire. Portugal's currency edges do not establish the required krona edge, so Portugal remains open on the currency intervention. The exact label “The crane” resolves to `Q10563` (Grus) in the authorized namespace. The demanded predicates return no edges for it in this pack. The alias alone neither verifies the discourse referent nor excludes it. “Spain” has multiple authorized-namespace hits, so the selector abstains without surveying those hits for favorable edges. The frozen test results use the pack as an open-world evidence source.

Observed source release is `wikidata5m`. Capital edges are Portugal–Lisbon `edges.csv:10925404` and Sweden–Stockholm `edges.csv:9267959`. Currency edges are `edges.csv:10925415`, `edges.csv:10925474`, and Sweden–krona `edges.csv:9268040`. The Portugal official-language edges are `edges.csv:10925459` and `edges.csv:10925414`. The CLI lists source IDs per run. The memory test replays the same aliases and edges through the existing memory store, verifies the same full summaries, and checks that foreign evidence cannot support an assumption.

The results demonstrate a bounded mechanism for relation-sensitive contraction given an available syntax circuit, a licensed lexicon entry, and attested edges. They do not estimate gains on naturally occurring dialogue or resolve the lid example. The original transfer panel’s reviewer had identified the crane case and the lid case as origin-ranking failures.
