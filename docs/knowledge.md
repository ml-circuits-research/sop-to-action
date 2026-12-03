# Local knowledge packs

Olivaw uses the portable SQLite pack by default when installed. The portable pack contains Simple English Wikipedia article leads, a bounded sample of full article text from English Wikipedia, a bounded subset of WordNet noun definitions, and a graph of linked entities, lexical senses, commonsense assertions, and ontology axioms. The optional source-oriented pack includes US GeoNames and broader flat WordNet records for exact-label lookup. Both databases open read-only.

## Install and verify the portable pack

Use Node.js 22.13 or later and Python 3.11 or later. Keep a sibling `soplang-nlu` checkout for chat and the schema statistics command. From the project root of a fresh checkout, run:

```sh
python3 -m venv .cache/knowledge-venv
. .cache/knowledge-venv/bin/activate
python -m pip install -r tools/knowledge/requirements.txt
npm run knowledge:browser
npm run knowledge:stats
npm run knowledge:lookup -- Saturn description
npm run knowledge:lookup -- "kinetic energy" kind_definition
npm run knowledge:graph -- jazz --limit 6
npm run chat -- --once "What is Saturn?"
```

The first build needs network access for the pinned dependencies and source releases. It writes `knowledge/data/browser.sqlite`; keep space for the source cache, the intermediate streams, and the temporary database as well as the installed file. The Saturn lookup should produce a `kb.record` with the Simple English Wikipedia article URL, and chat should render its description. The graph command emits sourced `kb.edge` wires. Statistics report the selected database, per-source counts and SOP digests, graph totals, schema types, stage rules, native bindings, defaults, and templates. Add `-- --distinct` to count the distinct normalized record labels and relation names.

The statistics command reads the installed stage program. Per-stage `rules` and `bindings` count declarations in distinct rule and binding files. `defaultWires` counts facts from the stage’s preference and context files. `budgetWires` counts the separate execution budgets from the preference file. The global `templates` count covers whole-reply templates and `fragmentTemplates` counts the reusable event fragments. Both count each default file once across stages. `localTypes` counts unique declared type names across the standard local schema files. Database totals count flat records and graph edges as `assertions`. Adding indexed label pairs gives `dataWires`. For the version-two pack, `sopCatalog` reports the additional stored SOP wires by type, and `totalWires` includes those wires once. Repeated slots and SQL indexes do not add to that total.

The current version-two release occupies 945,422,336 bytes (901.6 MiB) within the 1 GiB cap. Its 95 local SOP sources contribute 2,572 wires in 39 independently named worlds, including 428 rewrite rules. The active pack holds 5,250,748 wires in total. It contains 241,787 article leads, 3,708 English Wikipedia full-text records, 103,409 WordNet noun-sense definitions across 78,615 indexed spellings, 3,167,813 typed edges across 763 predicates, and 1,731,459 indexed label–term pairs. Compare the installed counts and digests with the [portable release manifest](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/data/browser-manifest.json).

The installed file has SHA-256 `e6863f127a44797858b098ceaa2a36a87bb62d4a7bc1488fbc5b16e9e628c4ff`. Earlier indexed-property receipts use the first version-two pack, SHA-256 `d29c8a76630a99963929308b65300f8cd9df72512b7413ba430be4086aec607d`. Its frozen build inputs and replay instructions are recorded separately. [Versioned SOP catalog builds](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/sources/sop-catalog.md#reproduce-the-first-version-two-release)

A graph statement has a subject, a predicate (the relationship type) and an object. The Wikidata5M projection contains 1,497,027 statements across 650 distinct predicates. Wikidata property P36 (“capital”) appears on 11,453 stored edges, including Portugal → capital → Lisbon. Of the 650 predicates, 642 have preferred English names. The property importer emits one lexical knowledge wire for each named predicate. The eight missing names remain identifiable in the generation receipt. [Generated property knowledge and reproduction procedure](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/data/wikidata5m)

For an existing installation with the pinned version-one graph, run `node tools/knowledge/upgrade-browser.mjs`. It builds the new index locally in a staged copy and preserves the exact previous pack for historical evaluations. The same active file now holds graph edges, records, schema, lexical knowledge, native rewrite rules, preferences and CNL templates. Each stage still chooses how to obtain its installed program. The indexed A2 property strategy reads matched lexemes from the store and verifies orientation policy. [Indexed source inventory, query API and build procedure](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/sources/sop-catalog.md)

### How a new property can reuse an existing rule

The following declaration connects an English nominal head in the syntax circuit to an identifier in the graph. The store can use the identifier to retrieve statements from the declared source.

```sop
@wikidata5m.property.P106 relation.lexeme head="occupation" predicate="http://www.wikidata.org/prop/direct/P106" namespace="http://www.wikidata.org/entity/" source=wikidata5m
```

Consider a circuit asking for the occupation of Jane Austen. A2 needs evidence that the current goal owns the “occupation” nominal and that its grammatical relation points to the nominal for Jane Austen. A declared reading can then put Jane Austen in the subject slot and use P106 as the predicate. Each returned object keeps the identity of the original graph statement. The same structural rule can bind a work and its genre, with different lexical knowledge and graph facts. A mention of “occupation” elsewhere in the circuit supplies no owner for this goal. [Property ownership rule](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/native-relation-evidence/scope.sop)

Schema wires define the slots each declaration can use. Lexical and factual knowledge supply the values. Rewrite rules connect wires that share a goal, a role or an identifier. Preferences can rank interpretations that meet those conditions. A useful test of generality is to keep the rule fixed, change the property and entity, then remove or reverse the ownership link and check that the previous answer loses its support.

The stage evaluation measures transfer in two ways. A controlled census supplies the same typed ownership relation once per named predicate and checks every observation against the original SQLite edge. A separate replay uses unchanged formalizer output and dialogue history to measure how often that structural relation occurs unprompted. A licensed read, an unresolved alternative and a mere lexical match have separate counts. [Breadth census](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/wikidata-properties/breadth.md) · [Conversation replay](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/eval/wikidata-properties)

The label importer retains the source’s preferred-name flag on the validated `kb.label` wire. The portable index has 361,513 preferred English display names keyed by term. This is an index of existing labels, so its entries do not add new assertions to the wire count. A graph comparison joins and compares term identifiers. The renderer uses an indexed preferred name, an unambiguous alias, or the term identifier if the pack supplies neither. Older packs remain readable.

## Choose a database or use memory

Chat and `knowledge:lookup` prefer `knowledge/data/browser.sqlite` and fall back to `knowledge/data/knowledge.sqlite` when the portable file is absent. Use `--db` to choose a file explicitly. The graph CLI defaults to the portable database and expects a graph-capable file.

```sh
npm run chat -- --db knowledge/data/browser.sqlite --once "What is Saturn?"
npm run knowledge:graph -- --db knowledge/data/browser.sqlite --iri http://www.wikidata.org/entity/Q42 --predicate http://www.wikidata.org/prop/direct/P19
npm run chat -- --storage memory --once "What is Saturn?"
```

The memory CLI starts with an empty store. For fixtures, pass parsed `kb.record` wires as `records` to `createSynthesizer({ storage: 'memory', records })`. The synthesizer also accepts `edges` and `aliases` for graph methods. The lower-level `openKnowledgeStore` also accepts explicit graph edges and aliases in memory mode. [Public API](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/index.mjs)

### Optional source-oriented fact pack

Activate the same virtual environment and run:

```sh
npm run knowledge:import
npm run knowledge:stats -- --db knowledge/data/knowledge.sqlite
npm run knowledge:lookup -- "Mount Rainier" coordinates --db knowledge/data/knowledge.sqlite
npm run knowledge:lookup -- rabbit hypernym --db knowledge/data/knowledge.sqlite
npm run chat -- --db knowledge/data/knowledge.sqlite --once "What is Saturn?"
```

The [historical fact-pack manifest](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/data/manifest.json) records 10,270,086 records and the SHA-256 of each uncompressed SOP stream from the original full build. Its Simple English Wikipedia digest describes the legacy first-line projection. An existing `knowledge.sqlite` from that build retains the original texts. A fresh source-oriented build uses the current opening-extract adapter and preserves source record counts. A [record wire](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/data/record.sop) carries a display label, relation, value, source key, and source record identifier.

| Source | Records | Projection and evidence |
| --- | ---: | --- |
| Simple English Wikipedia | 241,787 | Opening extract from the first nonempty physical line. The source ID is the article URL, which links to contributor history and license. |
| US GeoNames | 8,874,312 | One record per available coordinate pair, country code, feature code, or timezone. The source ID is the GeoNames feature URL. |
| Princeton WordNet 3.1 | 1,153,987 | English sense definitions, synonyms, and named lexical or semantic relations. The source ID identifies the synset part of speech and release offset. A relation to another synset projects a representative lemma as the value. Use the portable WordNet graph for distinct sense and synset identities. |

The upstream GeoNames URL rotates. The repository carries the original [GeoNames snapshot](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/sources/snapshots/geonames-us-20261202.zip) unchanged under CC BY 4.0. The [source catalog](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/sources/releases.json) pins the input bytes and gives attribution and redistribution terms.

## Rebuild and verify offline

Queries run locally against the installed database. For a rebuild, the importers reuse verified raw files in `.cache/knowledge-inputs/<sha256>` and bundled snapshots. Repeat the original import command offline when all required inputs and Python dependencies are already available. If an upstream URL serves different bytes, restore the pinned input or review and pin a new release.

To rebuild SQLite directly from previously generated SOP streams:

```sh
node tools/knowledge/build-browser.mjs
node tools/knowledge/build.mjs knowledge/data/knowledge.sqlite knowledge/data/simplewiki.sop.gz knowledge/data/geonames_us.sop.gz knowledge/data/wordnet31.sop.gz
```

The first command uses `knowledge/data/simplewiki.sop.gz`, `knowledge/data/enwiki.sop.gz`, and the WordNet definition, graph, and label streams in `knowledge/data/browser-inputs/`. If the existing graph inputs are already present, regenerate the English Wikipedia sample and the WordNet definition stream from the cached archives before rebuilding.

```sh
python3 tools/knowledge/convert.py enwiki \
  .cache/knowledge-inputs/382e7f6f09e488b24793a7f7cfc659879d5a22da2cf2efec6491665f0c019677 \
  knowledge/data/enwiki.sop.gz
python3 tools/knowledge/convert.py wordnet31 \
  .cache/knowledge-inputs/2a9e7da7d0c17ad875e4171a4d28ae17ab6969c7d67f1cf0f59d65c66d0fdd37 \
  knowledge/data/browser-inputs/wordnet31.kind-definitions.sop.gz --kind-definitions
```

The source-oriented build requires all three of its fact-pack streams. Generated streams and databases are local build products. The index builders validate the SOP declarations and check SQLite integrity before atomically replacing the installed file. The portable build interns identifiers, indexes outgoing and incoming edges, and enforces a 1 GiB limit on the uncompressed database including indexes. Re-run the lookup and statistics commands after rebuilding to verify the result.

## Portable sources and attribution

| Source | Portable projection |
| --- | --- |
| Simple English Wikipedia | One opening extract per eligible article. The extract uses the first nonempty physical line and may be shortened at a defensible sentence boundary. The original source includes lists and disambiguation pages. |
| English Wikipedia | 3,708 complete text fields as supplied by the cleaned-text dataset, using the `article_text` relation. Each record preserves the page ID, title, and exact article URL from the pinned shard. |
| Wikidata5M | Direct entity-to-entity statements. Selection ranks anchors by incoming edges across the full release, caps outgoing neighbors per property, and retains a connected component under an edge budget. Each retained edge cites its source CSV row. The projection omits qualifiers, statement ranks, and literal values. |
| Wikidata English terms | Exact-ID join of preferred English names and a bounded selection of aliases from pinned CC0 Parquet files. Label wires carry the term IRI, text, and release key. Labels and statements have different snapshot dates. |
| ConceptNet | English-to-English assertions. Stable sampling spends less space on high-volume relations and keeps rare relations. Evidence identifies the original row, assertion, dataset, and license. Each assertion represents a claim from its source. |
| WordNet 3.1 | Lemma-to-sense, sense-to-synset, lexical-domain, and lexical or semantic pointer edges, plus a separately indexed `kind_definition` record for each eligible noun sense and lemma. Release-scoped URNs preserve distinct senses. |
| Schema.org, RDF, RDFS, OWL, SKOS | Published URI-to-URI assertions, including subclass and property relationships. The catalog records the literal and blank-node triples outside this projection. |
| Human Disease Ontology | Disease classes, names, synonyms, cross-references, and supported OWL structures. The adapter preserves the semantics of restrictions. Wikidata P699 cross-references come from an attributed snapshot. |

Before selection, Wikidata5M supplied 20,624,575 candidate edges and ConceptNet supplied 3,423,004 English assertions. The index retained 1,497,027 and 672,365 respectively. Source attribution and licenses travel with the graph index. Preserve the source notices and applicable attribution and share-alike terms when redistributing a generated pack. [Graph sources](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/sources/graphs.json) · [English label sources](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/sources/label-releases.json) · [Description sources](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/sources/releases.json) · [ConceptNet credits](https://github.com/commonsense/conceptnet5/blob/master/DATA-CREDITS.md) · [Wikidata5M distribution](https://networks.skewed.de/net/wikidata5m) · [WordNet redistribution notice](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/sources/wordnet31.LICENSE)

The `kind_definition` projection retains WordNet noun synsets that have an ordinary noun hypernym and no outgoing instance-of pointer. A synset may still be the class of named instances. Each selected lemma must already be lowercase in the release. The importer replaces underscores with spaces, keeps the source gloss, and cites the same release-specific sense identifier as the graph, including the noun offset and lemma position. The projection is a lexical retrieval filter. Its name carries no guarantee that an entry represents an ontology class or that a query has a unique sense. Distinct glosses for one spelling remain available as separate evidence.

## Relational hint index experiment

An isolated knowledge experiment asks which predicate might be worth inspecting for an entity. Its SOP policy selects a graph source, an exact membership predicate, support thresholds, exclusions and work limits. The read-only SQLite operation profiles the distinct peers of each direct type, emits `kb.type_relation_support` metawires, and ranks `kb.relation_lookup_candidate` hints. Each hint cites the entity's membership assertion and a source-local support wire with training cohort and release digests. It names a predicate to check; it supplies no object and asserts no missing edge. This operation is not installed in A2 or the demo. [Policy](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/type-relation-support/catalog.sop) · [Schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/data/type-relation-support.sop) · [Source operation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/knowledge/src/type-relation-support.mjs)

The frozen held-out test hides one recorded predicate per selected entity, removes test entities from training, and asks whether the hint list recovers that predicate in its first three entries. A 256-dimensional vector-symbolic signature arm binds type and predicate roles into a fixed-width vector and ranks source predicates by similarity. On the four source panels, the type-support operation recovers 22/24 Wikidata instance predicates, 12/24 subclass predicates, 0/9 ConceptNet predicates and 8/23 WordNet predicates. The signature arm recovers 18/24, 15/24, 5/9 and 15/23 respectively. A train-only predicate-frequency baseline recovers 11/24, 6/24, 6/9 and 5/23. The 95 type-support candidate slots include 42 hidden predicates; the 231 signature slots include 53. Other suggested predicates are unconfirmed under an incomplete graph, so those fractions are not factual precision. Signature scoring took a median 0.04–0.69 ms per source panel after feature loading; the SQLite operation with provenance took 0.66–1.79 ms. This is a retrieval experiment, with no measured effect on A2–A7 reply quality. [Evaluation protocol and limits](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/knowledge/eval/type-relation-support/README.md) · [Frozen receipt](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/knowledge/eval/type-relation-support/receipt.json)

The proposed weak or metaphorical type is a defeasible relational-role profile rather than another subclass edge. A second experiment removed the type feature and the known-type gate while preserving incoming and outgoing relation roles separately. On the same 80 masked-property subjects, the typed directional signature recovered 56 predicates in the first three positions; the relation-only outgoing signature recovered 25; the relation-only directional signature recovered 50. With every training peer sharing a captured direct type removed per subject, the directional signature still recovered 36. This supports further study of structural hints across type boundaries; the small source-bound panel does not establish broad analogy quality.

An experimental SOP policy also defines strict `verification_priority` and exploratory `hypothetical_analogy` uses. Thresholds are fitted on 26 reserved subjects and reported on 54 others. In the cold-type arm, strict mode emitted 11 hints and recovered 11 hidden predicates; exploratory emitted 24, recovered 12 and left 12 unverified against the held-out target. A live control with all observed properties visible still yielded 10 strict and 32 exploratory suggestions absent from the source snapshot. Absence in an incomplete graph is not a falsehood. Both modes only produce source-cited proposals, never asserted facts. The VSA index remains a separate retrieval experiment. Response fluency and usefulness remain unmeasured. [Directional signatures, modes and calibration](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/knowledge/eval/relational-vsa/README.md) · [Refactoring plan](https://github.com/ml-circuits-research/sop-to-action/blob/main/refactory_plan.md#relational-intuition-index-weak-types-and-holographic-signatures)

An opt-in native A2 experiment reuses the strict and exploratory mode names with source-local symbolic similarity. Exploratory mode uses bounded SQLite reverse lookups to find peers that share observed predicate/object pairs, then adds source-cited hypotheses to a validated advisory circuit. The installed-pack replay recovered hints for 34 of 47 admitted masked subjects. A separate unmasked cohort produced 46 unverified hints across 22 of 48 cases where the pack lacked the requested predicate. All 158 controlled and installed-pack pairs preserved their canonical A2 and A3 circuits and added zero asserted edges. The masked positive cohort measures recovery. Class inference and reply quality remain unmeasured. [A2 experiment and receipts](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/native-relation-hints/README.md)

A separate [stage-local class hypothesis experiment](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/class-hypotheses/README.md) groups peer evidence by a declared class relation. It consumes captured predicate/object features in SOP, outside the native session. On the installed pack, it recovered 59 of 108 masked classes in the first three suggestions, including 51 of 89 cases with no other visible class. In a separate unmasked cohort of 58 subjects with no captured class, 27 subjects received source-unverified hypotheses. The experiment leaves the gap between language and captured features unresolved.

The English Wikipedia sample uses the first of 41 shards from the pinned 2023-11-01 dataset. The converter validates numeric page IDs and canonical URLs, then accepts complete text fields of 200 to 16,000 UTF-16 units with no disallowed control characters. It orders eligible pages by SHA-256 of the fixed sample seed, a NUL separator, and the page ID, and takes the longest prefix within a 12 MiB UTF-8 text budget. The released sample contains 12,581,523 text bytes. The single-shard selection, length filter, and byte budget limit title coverage and favor shorter articles. The sample is independent of request and evaluation topics. The release lists CC BY-SA 3.0 and GFDL, with some text available under CC BY-SA only. Preserve article URLs and the release's attribution and license metadata when redistributing. [Pinned dataset card and licensing](https://huggingface.co/datasets/wikimedia/wikipedia/blob/b04c8d1ceb2f5cd4588862100d08de323dccfbaa/README.md#licensing-information)

For supported named English Wikipedia requests, chat delivers a sourced excerpt from the opening paragraph of a stored article. In the measured English Wikipedia sample, 3,416 of 3,708 records yielded one or two complete sentences under this policy. For Simple English Wikipedia, chat can cite the available opening extract.

The Simple English Wikipedia adapter begins with the source's first nonempty physical line after trimming surrounding whitespace. A line that ends in sentence punctuation is retained verbatim. For a nonterminal line, the adapter considers interior punctuation before uppercase continuation. It excludes ellipses, recognized abbreviations and initials, and boundaries inside unmatched brackets or quotation marks. It retains the longest eligible source prefix, preserving internal whitespace and punctuation. The adapter retains the original line if it finds no eligible boundary. It reads no continuation line for the extract, so a source line break cannot pull in a heading, list or later paragraph. The boundary checks are conservative heuristics. The remaining raw extracts can contain incomplete prose.

The previous first-line projection had 9,448 lines without terminal punctuation under the current audit rule. The revised projection shortens 2,717 to a source-exact prefix and retains 6,731 nonterminal lines, for the same 241,787 records. The pinned source has 6,214 multiline opening blocks. The extract never includes their later lines. A paired replay under runtime revision `92b059e` found identical transcripts on all 665 turns across the reserved WildChat samples `general-transfer-01` and `conversation-transfer-02`. Reproduce the source audit with the pinned input.

```sh
python3 tools/knowledge/simplewiki.py \
  .cache/knowledge-inputs/31bded16768a47c286becd292079122f5d7d4397a17b87d4250a00ccd581e6f0
```

## Lookup limits and measured coverage

Record lookup matches labels after case, Unicode, and whitespace normalization and parses only the selected records. Multiple senses and shared place names can yield multiple values, each with its own source identifier. The graph CLI bounds alias candidates and neighbor counts, caps output at each hop, and allows up to four hops. It uses a composite index for predicate filters. Chat handles admitted description and coordinate lookups against available records. Chat also executes bounded one-hop graph lookups for declared comparison criteria. It keeps ambiguous names unresolved and returns source edges for traversed properties. Chat does not support general multi-turn clarification or arbitrary graph-path planning. [CLI guide](https://github.com/ml-circuits-research/sop-to-action/blob/main/demo-chat/README.md)

Unscoped record lookup is a raw view across relations. Pass `description`, `kind_definition`, or `article_text` to select a relation. Ordinary factual chat lookups carry their explicit relation through execution.

Run the fixed retrieval audit against the portable pack:

```sh
node eval/knowledge/audit-domains.mjs
```

In the graph release recorded in the domain audit, 12 of 12 domains met the minimum diversity criterion and 9 of 12 passed the stricter check. The graph contained the intended Wikidata ID for all 36 probes. Exact English label resolution returned the intended ID in 34. These historical probes measure retrieval for the selected concepts independently of dialogue phrasing. [Domain probes](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/knowledge/domain-probes.json) · [Domain audit results](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/knowledge/domain-audit.md)

On one Linux desktop, headless Chrome 157 with SQLite WASM 3.54.1 streamed the pack from localhost into OPFS in 2.12 s. The warm query for `jazz` followed two indexed edges and returned at most eight witnesses, with a p95 of 0.60 ms. A fresh browser process reopened the file without another download. The test profile lacked persistent-storage permission. The query timing covers indexed browser lookup after import. [SQLite OPFS](https://sqlite.org/wasm/doc/trunk/persistence.md) · [Browser storage quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

On the same machine, the BrainVSS chat process opened in 1.50 s. Four warm, grounded factual questions took 145–197 ms end to end, and one longer unsupported question took 1.38 s. The five observations are a smoke test. General conversation latency and correctness need separate evaluation.

## Add a source

Register a reviewed release and its license in the source catalog. Implement a deterministic adapter that emits stable source keys and source record IDs. Check ambiguous and missing inputs with a small fixture, then convert and validate the full release and publish source counts and uncompressed SOP digests. A direct lookup can query a new record relation by name. Chat also needs a declarative mapping from an admitted question to that relation.
