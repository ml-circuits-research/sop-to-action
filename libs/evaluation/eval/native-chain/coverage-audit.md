# Native answer coverage audit

Run `node libs/evaluation/eval/native-chain/run.mjs --coverage-audit` from the repository root. [The receipt](coverage-audit.json) pins the frozen A1 panels, prior-frame window and browser SQLite pack. The audit assigns pools from fixture IDs and reads declared wire fields. The normal replay output is unchanged when the flag is absent.

| Pool | Turns | Missing syntax | Syntax without licensed goal | A3 actions | A3 questions | A3 composites | A5 invocations | A7 result-sourced sentences |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Fixed | 340 | 0 | 93 | 85 | 196 | 17 | 15 | 35 |
| WildBench | 16 | 0 | 8 | 7 | 3 | 1 | 0 | 0 |
| WildChat | 1,002 | 24 | 211 | 551 | 288 | 146 | 2 | 2 |
| MT-Bench | 160 | 9 | 16 | 102 | 68 | 27 | 0 | 0 |
| IFEval | 220 | 7 | 2 | 287 | 58 | 46 | 2 | 5 |
| ARC | 100 | 6 | 21 | 35 | 70 | 5 | 0 | 0 |
| **Total** | **1,838** | **46** | **351** | **1,067** | **683** | **242** | **19** | **42** |

A3 preserves 1,992 open obligations. Of the action obligations, 720 carry none of the audited event, demand, participant, record or relation fields. Another 312 carry only an event frame among those fields. Of 683 question obligations, 413 carry at least one typed information demand. A4 reports 1,729 obligations with a missing method, including 1,262 for which this is the sole blocker. These comprise 793 actions and 469 questions. The latter include 280 with a single matrix demand, as shown in the [method audit](../../../planning/eval/next-method-audit/README.md). Another 242 refinements cite unresolved composite activation. Ordinary refinement yields 19 captured-record reads. The remaining two obligations with a read method have open evidence or response scope.

A2 issues 47 captured-record receipts across 27 scopes. There are 30 matches, 16 misses and one record budget overflow. The sole relation receipt has an ambiguous label. The result-sourced sentences preserve 42 unresolved candidate values from the 19 executed reads. These counts measure evidence reach and provenance. The replay does not adjudicate the relevance of the candidate values to the request.

## Questions with demand as the only audited evidence

The 354 obligations in this cohort have neither a record scope nor a relation scope, event frame or participant site. On the originating A1 clauses, 101 have a nominal-port link only, 120 have a clause link only, 47 have both and 86 have neither. A link here is an incident `syntax.relation`, including ambiguous links. The property probe below applies stronger ownership and binding checks.

| Demand kind | Complement | Subject | Modifier | Oblique |
|---|---:|---:|---:|---:|
| Value | 125 | 30 | 0 | 3 |
| Selection | 17 | 59 | 0 | 2 |
| Manner | 1 | 0 | 51 | 0 |
| Quantity | 15 | 3 | 7 | 1 |
| Reason | 0 | 0 | 17 | 0 |
| Person | 7 | 4 | 0 | 0 |
| Degree | 0 | 0 | 7 | 0 |
| Place | 0 | 0 | 3 | 0 |
| Time | 0 | 0 | 1 | 0 |

The table contains 353 matrix demands. One further manner demand is nested. The receipt cross-tabulates every demand shape with its clause's link inventory.

## Predicate and argument binding experiment

The paired argument probe tests a bounded expansion of the currently declared nominal property shapes. It uses a unique matrix value demand owned by the same goal and clause, a distinct property nominal in the opposite clause port, and one explicitly attached unambiguous relation to an independently identified owner nominal. It assembles full property and owner labels from A1 dependents and heads, removing a leading declared article. Requests with unresolved dependent scope or an owned response constraint are outside this cohort. The probe uses the existing SQLite release, catalog lookup and graph edge budget. Its permissive hit count checks both directions regardless of the installed direction grants. A browseable graph edge could still have the wrong sense, direction or qualifiers for the request.

Across all pools, 19 turns meet the structural pairing checks. Three have a uniquely resolved owner, six have ambiguous owners and ten have an unmatched owner. Two turns have a property catalog match. Neither has a uniquely resolved owner. The upper bound is therefore zero new SQLite edge hits for this cohort even with both directions available. The candidate property forms and owner labels carry separate evidence. Counting every nominal mention as an owner or mapping from a bare property head would assess a different cohort.

The property catalog supplies a surface head, predicate IRI, entity namespace and release source. Exact lookup may return multiple predicate declarations for one head. Direction grants live in separate SOP declarations. These fields do not establish verbal or oblique argument mappings, accepted qualifiers, or answer type constraints.

A next experiment could declare a relation frame with a verb or marker witness, demand kind and answer port, anchor port, entity namespace, predicate IRI, release source and lookup direction. A2 would require a unique same-clause matrix demand and an independently owned anchor in the declared port. It would cite their exact syntax and policy references in the scope. A preposition or other qualifier would need a declared interpretation with matching evidence before the scope could authorize a read. A4 would require a unique alias and matching scoped SQLite edge, adapting the existing relation-read premise to the declared answer port and kind. The current A4 value-demand guard and nominal-property scope would both need corresponding typed admission rules for additional kinds or frames.

Compare admitted A1 fixtures with ablations of demand ownership, anchor ownership and each qualifier, then replay against held-out turns and a pinned pack. Count an answer only if the output cites the same predicate, entity, grammatical scope and captured source edge and withstands those ablations. Report alias and direction ambiguity, abstentions, and judged answer relevance alongside invocation counts.

An exploratory whole-topic record probe also assembled exact labels across a single nominal relation without dropping the relation or its owner. It found two exact SQLite description matches on 24 eligible turns, including a request that admits several interpretations even with the exact label. A label match would supply a captured article candidate. The observed yield does not justify promoting broader record lookup to an answer method.
