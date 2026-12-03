# Native relation catalog width

From the repository root:

```sh
node libs/semantics/eval/native-relation-evidence/catalog-width/run.mjs > /tmp/catalog-width.json
cmp /tmp/catalog-width.json libs/semantics/eval/native-relation-evidence/catalog-width/receipt.json
node libs/semantics/eval/native-relation-evidence/catalog-width/run.mjs --preferred-sop
node libs/semantics/eval/native-relation-evidence/catalog-width/run.mjs --alias-sop
```

This offline experiment uses the pinned local English Wikidata label stream and installed browser SQLite pack. The runner verifies the label stream against the installed index metadata. For each normalized English label it requires an exact indexed direct-property predicate and actual outgoing data edges carrying that predicate from the `wikidata5m` release. It rejects a label if the normalized label maps to more than one Wikidata direct property in the indexed label streams. Reviewed rows retain precedence. The alternatives add either preferred property labels alone or all recorded English property labels and aliases that pass the same checks. There is no fuzzy matching or generated vocabulary.

The runner replays 1,358 saved native user turns from the [checksummed native archive](../../natural-dialogues/README.md) and counts normalized noun-head matches separately from directly goal-owned heads and scopes licensed by the existing SOP rules. It checks the reviewed arm against the normal SQLite-backed session and preserves its native goal roots and outcomes relative to the no-store session. Every explicit request in each arm is compared to the same label resolver with graph edges withheld. Edge observations must join exactly on subject, predicate and release. Additional scopes are checked with the existing property-owner rule for referential eligibility. None of the additional scopes met that rule, so the comparison had no expanded historical request to resolve.

| Catalog arm | Rows | Lexical turns | Lexical heads | Directly goal-owned heads | Eligible scopes | Explicit requests | Historical requests | Verified edge joins |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Reviewed | 7 | 4 | 4 | 1 | 1 | 1 | 0 | 0 |
| Reviewed + preferred labels | 621 | 62 | 68 | 7 | 1 | 1 | 0 | 0 |
| Reviewed + recorded labels and aliases | 1,911 | 344 | 473 | 66 | 6 | 2 | 0 | 0 |

The preferred-label arm added six directly goal-owned matches. None of these had an outgoing native `of` relation, so the arm added no eligible scope. The label-and-alias arm added 65 directly goal-owned matches, of which 11 had such a relation and five passed the scope rules. Four added scopes produced no request and one produced an unmatched label. The original request remained ambiguous in every arm. All scopes stayed open.

The alternatives improved lexical coverage. This cohort supplied no additional verified graph evidence and no basis to add a production catalog option. Using the text-free archive preserves all measured totals. The receipt records its checksum alongside the historical-pack and graph-data checksums.
