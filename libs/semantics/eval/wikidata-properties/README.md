# Wikidata5M native property names

The native relation projector accepts the opt-in `{ propertyCatalog: 'wikidata5m', knowledgeStore }` option. The default keeps the curated vocabulary. An indexed store looks up declaration candidates by folded native nominal head and keeps the original SOP identifiers and source records. A store without the SOP index uses the same checked-in catalog through a precompiled map. It sends only exact-head declarations relevant to the current syntax into the native ownership program. Curated declarations take priority only over equivalent rows for the same head, predicate, namespace and source. Distinct predicates with the same head survive as separate `lexical_ambiguity` candidates. An alias cannot inherit a grant written for a different head.

The [lookup policy](../../../../knowledge/stages/native-relation-evidence/property-lookup.sop) supplies the catalog name, lexical and orientation worlds, source and namespace, identifier conventions, fallback path and lexical budget. It cites the outgoing grants enabled for that catalog. The selector reads one more row than the declared per-head budget to detect truncation. On overflow, it withholds every reading for that head and reports it in `propertyCatalogSelection.overflowHeads`. No owner or edge query follows from the truncated set. A focused control uses the same selector with a different SOP-configured source, world, budget and identifier mapping.

The shared ownership program requires a licensed goal and an unambiguous property-to-owner relation. The opt-in `propertyShapes: 'of-and-possessive'` adds native possessive markers using the same structural guards. A bare nominal or conflicting ownership creates no graph request.

The [SOP routing rules](../../../../knowledge/stages/native-relation-evidence/property-classification.sop) distinguish ordinary directed reads from unresolved candidates. An unresolved candidate with one explicitly named owner can compare that entity's incoming and outgoing graph edges. Each observation preserves the exact endpoints, predicate, direction of the probe, release and source record. These observations have their own type and remain provisional. They produce no ordinary relation evidence, planning read or answer. An installed outgoing grant can authorize the existing directed read path. A2 verifies a grant returned by the indexed policy world against the installed SOP policy. A4 independently checks orientation admission before a read can enter the pipeline.

## Replay

```sh
node libs/semantics/eval/wikidata-properties/prepare.mjs
node --test libs/semantics/eval/wikidata-properties/controls.test.mjs
node libs/semantics/eval/wikidata-properties/run.mjs --require-index
```

The generator uses the original graph release, retained as `browser-v1.sqlite` after an indexed release is installed. The indexed replay queries the real database and compares all 642 lexical declarations plus their schema declarations and source provenance. The turn replay uses 480 official captures, 321 frozen transfers and 1,358 natural-dialogue turns. It reports heads matched, owned scopes, provisional observations and verified edges separately. The runtime alternatives use the same captured typed frames and prior context. No text is reparsed and no external service is called.

The real graph controls exercise three new authorized families through A2–A6 and return exactly two occupation values, one country value, and three genre values. Unlicensed birthplace controls preserve one forward and one inverse observation separately without a directed read. The tests cover ambiguous owner resolution, a real lexical homonym, an alias that lacks its own grant, a forged indexed identity and scope mismatches.

## Captured coverage

| Cohort | Turns | Curated head matches | Expanded head matches | New scoped candidates | Added verified edges |
| --- | ---: | ---: | ---: | ---: | ---: |
| Official | 480 | 0 | 45 | 1 | 0 |
| Transfer | 321 | 1 | 33 | 0 | 0 |
| Natural dialogue | 1,358 | 4 | 70 | 0 | 0 |

The one new official candidate lacked an eligible explicit owner for a provisional probe. The natural cohort retained its one existing curated scope, with an owner resolution attempt and no neighbor query. The possessive option added no scopes on the captured cohorts. It did add an oriented read in a controlled possessive query. The expanded projector selected at most three declarations on any captured turn. These are lexical and structural coverage counts. They give no evidence of a newly answered benchmark turn.

The [indexed replay receipt](receipt.json) records both arms and controlled graph joins. Pass `--details` for per-case scope diagnostics.
