# Nominal information transfer

The panel contains 69 unchanged single-turn English requests from the pinned WildChat-1M pool. Selection excludes conversations in the `general-transfer-01` and `conversation-transfer-02` reserved 1% samples and the earlier document-production natural panel. The frozen result also has zero overlap with the previously recorded explicit-fiction and bounded-writing cohorts. [WildChat attribution, license and source revision](../../external/data/WILDCHAT-NOTICE.md).

The selector takes the first 15 unique normalized prompts in seeded hash order from each of five wording groups, or the entire group when fewer than 15 qualify. The groups are small copular questions, descriptions, definitions, tell-me-about requests, and explicit writing or delivery requests for informational artifacts. The group sizes before sampling were 113, 122, 9, 25, and 82. The filter uses an inclusive 8–220 UTF-16-unit limit on trimmed text and retains the original text in replay. This deliberately samples different wording families and does not estimate their incidence in WildChat.

Gold annotations were assigned from the original prompts before examining baseline outcomes. They retain the intended referent, explicit format and attached requirements, with controlled evidence where a compact fact suffices. The request ID and original prompt digest bind each gold row to the source corpus. The fixed BrainVSS snapshot binds the ordered turn text and selected syntax. Both runtimes receive the same reader output. A reader failure or explicitly flagged truncation is reported separately. A reader that returns an incomplete graph with status `ok` remains part of the end-to-end measurement. This panel had no explicit truncation signals.

| Track | Cases | Measurement |
| --- | ---: | --- |
| Bounded | 18 | Exact referent, licensed relation, linked lookup receipt and source, controlled realization, requested artifact kind and checkable output requirements |
| Extended | 23 | Exact target diagnostics and any checkable output requirements. Open-ended content obligations lack sufficient gold evidence for full-delivery scoring |
| Ambiguity or uncertain referent | 5 | Exact target diagnostics. Two controlled polysemy cases also require two linked records and an ambiguous reply that does not deliver either value |
| Controls | 23 | Lookup routing diagnostics for adjacent tasks such as speculative descriptions, recommendations, personal experience and programming |

The controlled run supplies facts as isolated evaluation records with a distinct source tag and final-word decoys for compound labels. The trace must identify the intended referent and authorized relation through the plan, invocation, result, and source record. For excerpts, the checker validates the recorded offsets and text against the source. The delivered reply must be linked to a realization receipt and satisfy its applicable structural checks. Numeric word or character requirements use literal counts. The scorer uses 100 words as the upper bound for an unspecified brief description and 80 as the lower bound for a long paragraph. Those are evaluation conventions. The scored bounded responses also require evidence that each applicable size or count constraint belongs to the same artifact. The report shows the observable output checks and the matching plan bounds separately. The installed-pack run additionally requires frozen content markers in the reply. This is a strict lower bound on delivery from that pack and can miss synonymous answers.

## Replay

Run from the repository root using Node.js with SQLite support.

```sh
node eval/fixtures/information-transfer/select.mjs
node eval/fixtures/information-transfer/run.mjs
node eval/fixtures/information-transfer/run.mjs --pack knowledge/data/browser.sqlite
node eval/fixtures/information-transfer/run.mjs --runtime /path/to/another/checkout
```

The selector prints counts and the selection checksum. The runner prints grouped counts and individual checks keyed by the original WildChat ID. `capture.mjs` regenerates the BrainVSS snapshot from the same selection when the live reader is installed. Preserve the supplied snapshot for paired comparisons.

## Baseline

Runtime revision `de3fad5f9d91c81674eb668702d8a17b4b8fc116`. All 69 reader responses reported `ok`. The controlled run grounded 5 of 18 bounded targets and delivered 4 of 18 sourced replies. It grounded 2 of 5 ambiguity targets and delivered 0 of the 2 scored ambiguity responses. The extended track grounded 0 of 23 targets. One control routed to lookup and returned missing.

The installed browser pack grounded the same 5 bounded targets and delivered 0 of 18 strict sourced replies. The SQLite file had SHA-256 `48e275416900a8686664cbf8dd84386c0760348cca78623657b0cf2e2b833866`.

The ordered selection SHA-256 is `6073b12548e8eb0ae51bad38385f000632c4b4a6f861a0890d45541913112a67`. The frozen reader parse SHA-256 is `c72e91d8e7cd3d0da58ebca87923521e9f4540ea1ad15ba0fc25bff9db15e129`.

## Named English Wikipedia leads

After installing the browser knowledge pack with the pinned English Wikipedia article sample, run this from the repository root.

```sh
node eval/fixtures/information-transfer/article-probes.mjs
```

The probe compares whole-record selection with opening-paragraph selection over the 3,708 sampled records. The opening policy produced 3,416 usable leads, including 2,617 with two sentences. It declined 292 invalid leads. Whole-record selection found four usable extracts, declined 3,645 records and exceeded the sentence budget on 59. The probe checks source-relative offsets and verifies that every returned span stays in the lead paragraph.

The end-to-end probe uses the first 24 records in the deterministic shard order as article titles in the same authored prompt frame. It returned 12 English Wikipedia lead extracts with zero span errors. Nine requests produced no article proposal in syntax-to-plan. Three more had an unverified terminal-constituent check in syntax-to-plan, and refinement produced a diagnostic without an article invocation. In all three, BrainVSS rendered the words of a parenthetical qualifier without the parentheses. The SOP title rule supplies the aligned marker and proposed title to a generic check of the original text after that boundary. Refinement and lowering require a matching witness before enabling lookup. These probes measure opening extracts and earn partial credit on full-article summary requests.

The punctuation-free probe for *Alliaria petiolata* grounds the complete title and returns a source miss because the installed sample contains no article with that title. The original WildChat request ends with a comma after `petiolata`. The unmatched comma leaves its title unverified in syntax-to-plan, so no article invocation is formed.

Replaying the 30 original WildChat producer turns with `node eval/fixtures/artifact-revision/natural.mjs` yielded 25 generic unsupported replies, three document-unavailable replies, one retrieval miss on another request, and one unverified article title. All 30 had accepted reader syntax. The botanical case's first failed witness is in syntax-to-plan. The stage progress summary reports `plan_to_tool/empty` because refinement published a diagnostic and no executable plan. No producer exported an artifact.

## Single factual paragraphs

The paragraph route uses the same description index and source-span verifier as bounded descriptions. It requires an aligned topic with all qualifiers accounted for, an exact one-paragraph bound, and one eligible description record. It can retain up to three distinct complete sentences from the record's opening paragraph. A delivered paragraph is available as the preceding artifact to revision requests.

The religion-of-Nicaragua request grounds its full topic and exact one-paragraph bound. The controlled evidence run delivers a sourced paragraph, and the installed browser pack returns an exact-topic miss. The healthcare-in-Nicaragua request remains unplanned in the controlled run, whose description records supply no independent location evidence. The installed graph identifies Nicaragua as one entity with compatible sovereign-state and United Nations member-state classes. This verifies the whole qualified topic and the one-paragraph bound. The installed descriptions have no exact record for the full healthcare topic, so the request still delivers no paragraph.

A location check requires one aligned, unqualified argument on an explicitly owned `in` relation. It resolves the exact argument in the installed graph and checks every direct instance-of edge against the declared geographic classes. Compatible classes can coexist on the same entity. Ambiguous labels, conflicting or unclassified types, and incomplete evidence stop the bounded plan. This guards against reinterpreting language and length requirements as topic text. Long-paragraph requests remain outside this method.

On the installed pack, the same policy delivered sourced paragraphs for “Write a paragraph on time in Portugal” and “Write a paragraph about the Catholic Church in Portugal.” Use `npm run chat -- --once 'Write a paragraph on time in Portugal' --debug` to inspect the place proof, exact-topic retrieval, and separate output spans. “Write a paragraph about healthcare in Paris” stopped before description lookup because several distinct graph entities matched Paris.

## Source-linked fidelity and content markers

The runner reports two diagnostics alongside the original full-delivery score. `sourceLinked` verifies that the public reply is linked through the actual invocation and realization receipts to matching source text or a verified extract. For a noun-form fallback, it also verifies the grounded term, exact miss, ConceptNet mapping and WordNet record. For a definite-article fallback, it verifies the original aligned determiner and full subject, the exact miss and the separate title lookup that delivered the reply. `markerAgreement` counts source-linked replies that also contain every frozen content marker. The strict installed-pack score retains its original content, format and scope checks.

On the 18 bounded requests, the rerun compared revision `92b059e` and the current runtime against the same historical SQLite pack, then replayed the current runtime with the updated pack.

| Metric | Baseline, historical pack | Current, historical pack | Current, updated pack |
| --- | ---: | ---: | ---: |
| Exact topic grounded | 7 | 11 | 11 |
| Source-linked reply | 1 | 3 | 3 |
| Marker agreement on a source-linked reply | 0 | 0 | 0 |
| Strict installed-pack delivery | 0 | 0 | 0 |

The inventory reply is source-linked in all three runs. The current runtime also verifies the noun mapping and WordNet gloss for “pronouns” and the definite-article title fallback for the Incredible String Band. The band reply reproduces the stored description verbatim. With the historical pack the reply continues into an unfinished sentence about Woodstock. With the updated pack it ends after “popular in the UK.” The answer is source-linked in both runs. Neither the band description nor the pronoun gloss satisfies all frozen content markers.

The historical SQLite SHA-256 is `0760fbdbc39253695882629f2335bbea3c224691d8f2afb908f284b08258d811`. The updated SQLite SHA-256 is `1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84`. Place the baseline checkout beside a compatible `soplang-nlu` checkout, then run the same frozen-syntax evaluator from the current repository:

```sh
node eval/fixtures/information-transfer/run.mjs --runtime /path/to/92b059e/sop-to-action --pack /path/to/historical-browser.sqlite
node eval/fixtures/information-transfer/run.mjs --pack /path/to/historical-browser.sqlite
node eval/fixtures/information-transfer/run.mjs --pack knowledge/data/browser.sqlite
```

## Optional public-reply review

The saved Luna review covers all three bounded original requests with a found result in either the baseline or candidate run on the 939,008,000-byte pack. The judge saw five distinct prompt/reply pairs without runtime identities, traces or annotations. The inventory answer scored 3/3 in both runs. The pronoun definition improved from 0 to 3. The band description improved from 0 to 1. Rejudging the only changed reply after the pack rebuild produced the same 1/3. The shortened reply identifies the band's era and popularity but provides little detail. This is a selected three-case diagnostic. It does not estimate overall conversation quality. The strict installed-pack content-marker score remains a separate series.

The optional run is recorded in [the blind review](optional-quality-audit.json). To reproduce a transcript hash, use the runner's `--include-replies` option and hash the UTF-8 prompt, one NUL byte, then the UTF-8 reply. The normal evaluator never contacts a model.
