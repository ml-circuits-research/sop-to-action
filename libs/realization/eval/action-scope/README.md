# Native A7 action scope

This paired replay uses 1,838 frozen native syntax turns and a pinned browser pack. Both arms use the same A6 circuit and the installed pending-question wording. The baseline passes an empty `actionRoleCatalog`. The installed arm uses SOP action connectors.

One current imperative event can supply scope when exactly one directly attached port has a supported role. The join follows the A6 disposition and its A3 obligation back to the exact turn, goal, clause, event, role, port, and nominal. The connector catalog is applied after port uniqueness. The generic pending method template quotes the native nominal head after the authored connector. The installed connectors are `for` for a theme, `to` for a recipient, `into` for a target language, and `as` for a target format. The slot witnesses keep the full typed nominal and event evidence.

Alternative role candidates, explicit negation, owned response constraints, participant sites and reference-only heads keep the existing wording. When a higher-priority blocker supplies the wording, independently supported action scope is retained in `cnl.native_sentence.context_slot`. This field references the exact role and nominal slots. The original execution source, obligation, and complete blocker inventory remain on the sentence.

| Cohort | Turns | Enriched wording | Turns with changed wording | Context-only sentences | Distinct replies |
| --- | ---: | ---: | ---: | ---: | ---: |
| Natural | 1,358 | 119 | 118 | 14 | 259 → 319 |
| Official | 480 | 106 | 105 | 17 | 192 → 236 |
| Combined | 1,838 | 225 | 223 | 31 | 410 → 515 |

Of 793 formerly verb-only action sentences, 225 gained scope wording. The 568 remaining cases included 517 without a native event, 24 with an alternative port, eight with an owned constraint, seven without a supported port, six with multiple supported ports, three with a participant site, and three with an excluded nominal head. The rendered scope slots cite 224 theme roles through direct complements and one target-language role through a prepositional attachment. Context-only scope covered 29 dependent-scope blockers and two response-target blockers. Both arms retained 2,412 sentences and 42 result-sourced sentences. The replay checks complete A6 prefixes and agreement on source, obligation, status and blockers.

The controls exercise all four connectors and an unseen verb, custom role and prepositional attachment supplied by SOP. They also replace wording, ablate the connector catalog, keep sibling obligations local, withhold rendering for competing or tentative ports, and preserve supported scope beneath a higher-priority blocker. [Receipt](receipt.json) · [Controls](../../test/native-action-scope.test.mjs)

```sh
node libs/realization/eval/action-scope/run.mjs | diff -u libs/realization/eval/action-scope/receipt.json -
node --test libs/realization/test/*.test.mjs
npm run review:sop
```

Use `--sqlite-path` for the archived pack identified in the receipt. The earlier blind review contained preference labels that contradicted several written reasons. The earlier packet and review are retained as evidence of the wording issue. The new packet samples ten affected turns per cohort across single- and multiple-sentence shapes and excludes all earlier sampled turns. The rare prepositional case appeared in the earlier sample and is covered separately by the connector controls and full replay. The new packet gives A/B replies, source turn IDs and exact event-role evidence. Give the reviewer the packet and keep its separate `.key` file for unmasking. [New blind packet](connector-review.json) · [Earlier review](luna-blind-review.md)

The [second blinded Luna review](luna-connector-review.md) chose the connector version in all 20 fresh pairs, citing the supported nominal as useful specificity. Mean fluency was 4/5 for both versions; the recurring complaint was the shared formal phrase “I haven’t established how to carry out…”. This is one subjective judge on affected cases, not a population estimate or proof that a blocked answer satisfies the request. The `.key` file maps labels only after the blind judgments were written.

```sh
node libs/realization/eval/action-scope/run.mjs \
  --review-packet libs/realization/eval/action-scope/connector-review.json \
  --exclude-review-packet libs/realization/eval/action-scope/blind-review.json
```
