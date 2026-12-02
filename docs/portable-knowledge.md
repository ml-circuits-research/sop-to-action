# Portable knowledge

Olivaw has two local SQLite products. The portable pack is the default chat database when installed. It combines article leads with linked entities, lexical senses, commonsense assertions and ontology axioms. The source-oriented fact pack also contains the large US GeoNames projection. Each opens read-only. The chat entry currently consumes descriptions. The store and graph CLI expose typed edges and labels to the next generation of planning tools.

## Build and inspect

Activate the Python environment described in the [installation guide](knowledge.md), install the pinned requirements and run the commands from the project root.

```sh
python -m pip install -r tools/knowledge/requirements.txt
npm run knowledge:browser
npm run knowledge:stats
npm run knowledge:graph -- --iri http://www.wikidata.org/entity/Q42 --predicate http://www.wikidata.org/prop/direct/P19
npm run knowledge:graph -- jazz --limit 6
node eval/knowledge/audit-domains.mjs
```

Raw source bytes are hash-verified. The import generates SOP declarations for descriptions, edges and English labels. Intermediate JSONL files carry source-adapter rows. The SQLite builder validates the SOP streams, interns identifiers, indexes both traversal directions and checks database integrity before publishing the file. A 1 GiB limit applies to the uncompressed file including indexes. A failed rebuild leaves the previous database usable. The Git repository carries the schema, source pins, compact snapshots for rolling sources, adapters and build scripts. The generated full-size databases and SOP streams live in `knowledge/data/` on the build machine.

## Selection and provenance

| Source | Portable projection |
| --- | --- |
| Simple English Wikipedia | One opening paragraph from each eligible article. The median lead in this release has 33 whitespace-separated words. Titles can include lists and disambiguation pages. |
| Wikidata5M | Direct entity-to-entity statements. The builder counts incoming edges across the full release, ranks anchor entities, caps outgoing neighbors per property, and selects a connected component under an edge budget. Each retained edge identifies its source CSV row. The release omits qualifiers, statement ranks and literal values. |
| Wikidata English terms | Exact ID join of preferred English names and a bounded selection of English aliases from pinned CC0 Parquet files. Alias records carry the term IRI, text and release key. Labels and statements have different snapshot dates. |
| ConceptNet | English-to-English assertions. Stable sampling spends less space on high-volume relations and keeps rare relations. The evidence reference identifies the original row, assertion, dataset and license. Assertions represent claims from their sources. |
| WordNet | Lemma-to-sense, sense-to-synset, lexical domain, and lexical or semantic pointer edges. Endpoints and predicates use release-scoped URNs. Distinct meanings stay distinct. |
| Schema.org, RDF, RDFS, OWL, SKOS | Published URI-to-URI assertions, including subclass and property relationships. The catalog records the literal and blank-node triples outside this projection. |
| Human Disease Ontology | Disease classes, names, synonyms, cross-references, and supported OWL structures. The source adapter preserves the semantics of restrictions. Wikidata P699 cross-references come from an attributed snapshot. |

See the [graph sources](../knowledge/sources/graphs.json), [English label sources](../knowledge/sources/label-releases.json), and [description sources](../knowledge/sources/releases.json). Attribution and license travel with the graph index. Preserve the source notices and applicable attribution and share-alike terms when redistributing a generated pack. [ConceptNet data credits](https://github.com/commonsense/conceptnet5/blob/master/DATA-CREDITS.md) · [Wikidata5M distribution](https://networks.skewed.de/net/wikidata5m) · [WordNet license](../knowledge/sources/wordnet31.LICENSE)

## Query budgets and conversation

The lookup API bounds alias candidates and neighbor counts. A predicate filter uses a composite index. The graph CLI allows up to four hops and caps the total output at each hop. The database is a source of candidate evidence. The planner must still resolve the conversation's intended entity and property, rank relevant paths, retain their sources, and report ambiguity when several candidates fit. The [action design](action-tool-design.md) defines these contracts. The [fixed domain probes](../eval/knowledge/domain-probes.json) exercise retrieval independently of dialogue phrasing.

## Measured stopping point

This release occupies 852,459,520 bytes (813 MiB). It contains 3,167,813 typed edges, 241,787 article leads, and 1,731,459 indexed label–term pairs. There are 763 distinct predicates. Big source counts refer to candidate statements: Wikidata5M supplied 20,624,575 edges and ConceptNet supplied 3,423,004 English assertions before selection. The [installed manifest](../knowledge/data/browser-manifest.json) records the counts and source digests.

On the fixed, independent domain probes, 12 of 12 domains reached the minimum diversity criterion. The stricter check passed 9 of 12. The intended Wikidata ID was available for all 36 probes, and exact English label resolution returned the intended ID on 34. A probe is evidence of coverage for that concept. It cannot estimate completeness across an entire discipline. [Domain results and evidence](../eval/knowledge/domain-audit.md)

The final pack was streamed from localhost into OPFS through official SQLite WASM 3.54.1 and headless Chrome 157 on one Linux desktop. The import took 2.12 s. The measured query looked up the label `jazz`, followed two indexed graph edges and returned at most eight witnesses. Its warm p95 was 0.60 ms after import. A fresh browser process reopened the same database without downloading it again. OPFS persistence permission was false in the test profile. This measures indexed graph retrieval independently of the Node chat runtime, network transfer and browser eviction. [SQLite OPFS](https://sqlite.org/wasm/doc/trunk/persistence.md) · [Storage quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

For a direct short-query timing check, the BrainVSS chat process on the same machine opened in 1.50 s. Four warm, successfully grounded factual questions took 145–197 ms end to end. A longer unsupported question took 1.38 s. These five observations are a smoke test. Latency and correctness on general conversation remain separate evaluation targets.
