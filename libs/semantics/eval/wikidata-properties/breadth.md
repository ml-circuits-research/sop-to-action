# Indexed Wikidata property transfer census

```sh
node libs/semantics/eval/wikidata-properties/breadth.mjs > /tmp/wikidata-breadth.json
```

Use `--pack path/to/browser-stage.sqlite` to reproduce against a staged release. The script opens the database read-only and includes the exact SQLite digest and per-predicate rows in its JSON output.

The census inventories all 642 English preferred property declarations through the pack’s SOP catalog. For each predicate it takes the Wikidata5M edge with the lowest stored row ID whose subject has a preferred label. It chooses this anchor before running A2. Missing anchors, unresolved owner labels and budget limits retain their original place in the denominator. Both arms receive the same authored native `reading()` shape, with the property and sampled subject label supplied as nominal heads. The paired arms use the curated rules alone and the opt-in indexed catalog. An output citing a different predicate counts separately. A competing-ID group must cite multiple distinct predicates for the same syntactic ownership, and emitting an oriented read for that ownership fails the census. An independent comparison of the two lexicon inventories also checks that a previously oriented homonym retains all competing IDs under the indexed policy.

An oriented scope is counted when A2 supplies licensed direction and the requested predicate matches. A direction-unresolved candidate remains provisional, even when a probe sees an edge in the expected direction. The script checks the scope’s evidence through the request and receipt, checks provisional probe endpoint ownership, and corroborates the emitted subject, predicate, object and source row directly in SQLite. Edge corroboration measures captured graph evidence. Neither arm measures natural-language recognition, conversational relevance, factual accuracy beyond the snapshot, or action authority. The small authored controls in `run.mjs --controls-only --require-index` exercise known admissions and refusals. The full `run.mjs --require-index` replays natural and official typed inputs, where the A2 inputs lack this intervention’s deliberately supplied property and owner shape.

## Published v2 result

SQLite SHA-256 `d29c8a76630a99963929308b65300f8cd9df72512b7413ba430be4086aec607d`.

| Per-predicate disposition | Curated | Indexed |
| --- | ---: | ---: |
| No preferred subject label available | 4 | 4 |
| No matching scope or candidate | 632 | 0 |
| Provisional candidate with competing predicate IDs | 0 | 1 |
| Provisional candidate with direction unresolved | 0 | 628 |
| Oriented scope | 6 | 9 |
| Total indexed declarations | 642 | 642 |

Of the 638 sampled subjects, 138 labels resolved to multiple entities. The two arms saw corroborated observations under 5 and 7 oriented scopes, respectively, covering 10 and 13 edges. In the indexed arm, provisional probes found 751 corroborated observations across 460 predicates. For that arm, 136 provisional candidates had ambiguous owner labels and 9 outgoing probes exceeded their edge budget. The probe directions remain unresolved. The sampled label “motto” produced a curated oriented scope for P1451 while the census targeted P1546. The indexed arm retained both IDs as alternatives and emitted no oriented scope for either. Across the census, the curated arm emitted one oriented scope for a predicate different from the sampled target, and the indexed arm emitted zero.
