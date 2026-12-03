# Natural-dialogue inputs and opening-turn control

The default loader reads the checked-in pools and the 165 KiB `inputs.json.gz` pack. The pack stores frozen BrainVSS parses and historical Olivaw assistant replies and two-stage summaries. Case IDs and turn positions point into the existing corpus. User text comes from the corpus itself. The pack derives from syntax snapshots under `.cache/supplied-round/` and saved reports under `.cache/fluency-broad-eval/`. The loader recomputes each corpus manifest checksum and deterministic sample, validates each syntax payload checksum, and validates the compressed and uncompressed pack checksums, ordered case IDs, and turn counts. Derivation against the original local captures also checks the report's pool binding, categories, turn numbers, input text, parse statuses, and candidate counts. The historical reports record replay mode and NLU summaries. Their format does not independently attest the syntax payload checksum. The pairing follows the local broad-run script's supplied-round input paths.

The five records contain 637 conversation occurrences and 1,368 turn occurrences. Deduplication uses pool and source ID and checks identical ordered user text on overlap. Distinct case-turns use one complete recording per case, in order of precedence `fixed`, `wb`, `wildchat1`, `wildchat2`, `fresh`. The loader preserves each original cohort occurrence and reports any parse, stage summary, or assistant text disagreement on overlap. The distinct inventory contains 631 conversations and 1,358 turns. The fixed authored benchmark contributes 27 cases and 340 turns. The external pools contribute 604 conversations and 1,018 turns. All 727 later prefixes have saved preceding assistant text from the same historical run. The reports retain stage summaries for those turns and omit their full typed input circuits.

`opening-control.mjs` runs just the true opening turn of every distinct conversation. It builds the same turn-one graph as the runtime with empty carried context, uses the frozen syntax and recorded envelope where present, and invokes the installed common runner for `source_analysis` and `syntax_to_semantics` in order on the cumulative graph. It makes no NLU, downstream stage, or reply calls. It compares stage status, output count, and distinct types against the saved opening summaries. An independent symbol in this report is an emitted wire in the `sem.*` namespace. Presence measures production per opening. Mechanical eligibility requires parsed syntax, both stages quiescent, saved-summary agreement, and no flagged diagnostic or evidence-link issue. The check verifies exact UTF-16 mention ranges against the original user input, span ownership, roles and form linkage, candidate evidence and licensing, and application role provenance where emitted. An empty output can qualify if these conditions hold.

`opening-control.json` contains aggregate measurements, cohort bindings, and overlaps. Historical cohort columns use every occurrence, including duplicates. Opening-control cohort columns count each selected deduplicated replay in each cohort where the case appeared, even where another cohort supplied the replay's chosen parse. All openings are unscored for semantic plausibility in this control. Later turns contribute only saved stage summaries here. Conversation-prefix evaluation uses the loader separately.

From the repository root, check the portable data and regenerate the opening control with Node 22:

```sh
node libs/semantics/eval/natural-dialogues/inputs.mjs --portable
node libs/semantics/eval/natural-dialogues/opening-control.mjs \
  > libs/semantics/eval/natural-dialogues/opening-control.json
```

This also writes row-level metadata and hashes to the ignored `.cache/natural-dialogues/openings.json`. The loader reads original text locally for evaluation. See the [WildChat provenance and terms](../../../../eval/external/data/WILDCHAT-NOTICE.md).

With the original local captures present, `node libs/semantics/eval/natural-dialogues/inputs.mjs --verify` recomputes the capture projection and compares the full returned dataset against the portable loader. `--rebuild` explicitly rewrites the pack and its checksums from those validated inputs. The portable loader reads only the pack, its checksums, and the checked-in pools.

## Original WildChat prefix arm

This optional local arm recovers original WildChat assistant messages for matched multi-turn cases using the existing pinned Parquet cache. It verifies each source shard against the checked-in manifest, checks the source ID and exact ordered user sequence, and requires alternating user and assistant messages through the last selected user turn. Each preceding assistant message must pass English or Nolang, redaction, toxicity, privacy, safety, and bounded length checks. The screening is heuristic. The complete case is excluded when any necessary reply fails. The extractor retains no turn after the last selected user turn and stores only the accepted preceding assistant messages and status metadata in the ignored mode-0600 local cache. The historical Olivaw arm remains separate.

```sh
node libs/semantics/eval/natural-dialogues/original-wildchat.mjs --recover
node libs/semantics/eval/natural-dialogues/original-wildchat.mjs --summary
```

`loadOriginalWildChatDialogues()` returns the accepted conversations and aggregate outcomes. Rows retain their frozen BrainVSS parse. The assistant field carries the original response to that row's user input and is available only to later user stages. The final row's assistant field is null. These rows have no Olivaw stage summaries. Recovery uses the already-local Python 3.12 and PyArrow dependency and makes no downloads. WildChat is attributed to Zhao et al. and is distributed under ODC-By-1.0. [Pinned notice, citation, and terms](../../../../eval/external/data/WILDCHAT-NOTICE.md)
