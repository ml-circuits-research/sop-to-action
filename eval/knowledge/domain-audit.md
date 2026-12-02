# Browser graph domain audit

The final browser pack met the domain coverage target for **12 of 12 domains**. Each returned at least two independently identified named probes with typed evidence, 4–6 distinct evidence records, 7–35 informative predicates, and a two-hop path across three distinct entities. The stricter end-to-end check passed 9 of 12 domains.

| Domain | IDs present / 3 | Exact label hits / 3 | Typed outgoing / 3 | Typed incoming / 3 | Informative predicates | Evidence records | Two informative hops | Strict end-to-end |
|---|---:|---:|---:|---:|---:|---:|:---:|:---:|
| Astronomy | 3 | 3 | 3 | 3 | 17 | 6 | Yes | Pass |
| Physical science | 3 | 3 | 3 | 3 | 18 | 6 | Yes | Pass |
| Life science | 3 | 3 | 3 | 2 | 11 | 5 | Yes | Fail |
| Medicine | 3 | 2 | 2 | 2 | 8 | 4 | No | Fail |
| Earth and geography | 3 | 3 | 3 | 3 | 18 | 6 | Yes | Pass |
| History | 3 | 3 | 3 | 3 | 33 | 6 | Yes | Pass |
| Society and law | 3 | 3 | 3 | 3 | 29 | 6 | Yes | Pass |
| Economics | 3 | 2 | 3 | 3 | 9 | 4 | Yes | Fail |
| Math and computing | 3 | 3 | 3 | 3 | 16 | 6 | Yes | Pass |
| Technology | 3 | 3 | 3 | 3 | 29 | 6 | Yes | Pass |
| Arts and literature | 3 | 3 | 3 | 3 | 35 | 6 | Yes | Pass |
| Sports | 3 | 3 | 3 | 3 | 7 | 6 | Yes | Pass |
| **All probes** | **36 / 36** | **34 / 36** | **35 / 36** | **34 / 36** | | | **11 / 12** | **9 / 12** |

The cat probe returned no incoming Wikidata edge. The euro label missed the intended QID despite two-way typed adjacency. COVID-19 resolved to its Disease Ontology ID and its QID was present through an explicit cross-reference. The strict medicine check looked for the QID in label results and required QID-to-QID edges in both directions. The Wikidata-only medicine path uses “described by source” from disease to the *Brockhaus and Efron Encyclopedic Dictionary*, then “genre” to encyclopedia.

| Result | Initial pack | Final pack |
|---|---:|---:|
| Exact Wikidata entity IDs | 35 / 36 | 36 / 36 |
| Exact label resolution to the expected QID | 2 / 36 | 34 / 36 |
| Domains meeting the domain coverage target | 0 / 12 | 12 / 12 |
| Domains passing the strict topology check | 10 / 12 | 10 / 12 |
| Domains passing the strict end-to-end check | 0 / 12 | 9 / 12 |

The final pack added an English Wikidata label bridge and 75,834 Human Disease Ontology edges, including 10,847 explicit Wikidata disease ID cross-references. The integrated graph returned COVID-19 (Q84263196) → Wikidata disease ID cross-reference → DOID:0080600 → subclass of → DOID:0080599 and tuberculosis (Q12204) → Wikidata disease ID cross-reference → DOID:399 → subclass of → DOID:0050338. The JSON evidence also records paths through OWL restrictions using expression nodes and `owl:someValuesFrom`. These supplementary paths connect both identifier systems and retain their source semantics. [Human Disease Ontology release](https://github.com/DiseaseOntology/HumanDiseaseOntology/releases/tag/v2026-11-30) · [Wikidata disease ontology ID property](https://www.wikidata.org/wiki/Property:P699)

## Examples returned by the pack

| Path | Wikidata5M release evidence |
|---|---|
| Sun → part of → Solar System → part of → Local Interstellar Cloud | `edges.csv:13083141`, `edges.csv:13666158` |
| Water → has part(s) → hydrogen → part of → period 1 | `edges.csv:7839260`, `edges.csv:14064501` |
| United Nations → has part(s) → United Nations Economic and Social Council → headquarters location → Headquarters of the United Nations | `edges.csv:312439`, `edges.csv:3726666` |
| Apple Inc. → founder → Steve Wozniak → member of → National Academy of Engineering | `edges.csv:8587658`, `edges.csv:11813475` |
| Vincent van Gogh → place of birth → Zundert → shares border with → Wuustwezel | `edges.csv:14122149`, `edges.csv:20595419` |

The [full JSON result](domain-audit.json) includes canonical edge IRIs, predicates, direction, source and release row identifiers.

## Method

The 36 hand-picked probes in [domain-probes.json](domain-probes.json) represent 12 broad domains, with three distinct probes per domain. The probes were fixed before querying the finished pack. Entity IDs and English labels were checked against the [Wikidata entity API](https://www.wikidata.org/w/api.php?action=help&modules=wbgetentities). The audit measures retrieval for these probes.

A probe receives label credit only if the read-only lookup API returns the intended QID among the first 100 exact-label results. Neighbor queries use the Wikidata IRI directly and inspect up to 48 edges per direction. Directional credit requires a non-self Wikidata entity edge that is returned again with its predicate explicitly selected. Taxonomic predicates include instance of, subclass of, parent taxon, and taxon rank. Identity and reference or catalog metadata predicates have their own categories. The script counts the remaining observed predicates as informative. A domain passes the topology check when all three IDs exist and each returns typed edges in both directions, the domain returns at least two distinct informative predicate types, and it has a two-hop path across three distinct entities. Passing end to end also requires all three label lookups to resolve to the intended IDs. The separate domain target requires at least two exact-label probes with typed evidence in either direction, at least two distinct release evidence identifiers, at least three informative predicate types, and a three-entity two-hop path. Distinct evidence identifiers indicate separate records in the release. All three scores use the same frozen probes.

## Query latency

Milliseconds on one local read-only Node process, including decoding returned SOP wires inside the graph API and excluding database open, process startup and audit reporting. OS cache state was uncontrolled.

| Query | Calls | p50 ms | p95 ms |
|---|---:|---:|---:|
| Exact label lookup | 36 | 0.046 | 0.162 |
| Initial outgoing edges | 36 | 0.246 | 1.291 |
| Initial incoming edges | 36 | 0.711 | 1.084 |
| Predicate-filtered edge lookup | 69 | 0.046 | 0.675 |
| Second-hop expansion | 70 | 0.033 | 0.327 |

Run `node eval/knowledge/audit-domains.mjs [path/to/browser.sqlite]` from the repository root. This run used a 852,459,520-byte pack with SHA-256 `30572da64a4301ab89056e03c6280ab904ffe4e7f989bb27d58e3c42d3d361ae`.
