# Native observation realization evaluation

The 122 input-first Markdown cases freeze the public A6 outputs for 108 official turns and 14 authored SQLite controls. Each case binds its typed request to the upstream fixture. The results section records a contract, with no raw prompt or response gold.

Run from the repository root.

```sh
node libs/realization/eval/native-observations/run.mjs
node --test libs/realization/eval/native-observations/oracle.test.mjs
node libs/realization/eval/native-observations/run.mjs --verify-source --verify-sqlite
```

The default run uses frozen A6 circuits. Its no-store arm covers every case. Its display-name arm replays the positive cases with the captured names from the pinned SQLite release. The source-backed option regenerates the A6 handoffs and compares them with the frozen cases. The SQLite option checks the pack digest and repeats the display-name calls against the actual read-only store. It verifies each lookup against the frozen capture. No A1, language model, chat, or network is needed.

The hard gate verifies incoming evidence and obligations, the source of each rendered sentence, every observed value, provenance of display names, honest no-result and pending wording, and absence of completion or exhaustive claims in the tested forms. It compares the user-visible result after renaming and reordering typed wires. Focused tests challenge cross-injected values, missing output, unsupported completion claims, and label budgets.

Sentence shape, visible evidence phrases, uncertainty markers and raw identifiers are diagnostic counts. They are simple surface checks and do not measure human fluency or understanding. The optional `--packet` mode runs the source-backed gates and focused tests first, then writes a masked human-review panel and separate digest-bound key to the ignored `private/` directory. The panel mixes actual outputs, including a label-free fallback, with deliberately degraded controls.

To regenerate the typed Markdown inputs, run `node libs/realization/eval/native-observations/prepare.mjs --write`.

## Results

| Arm | Turns | Observation sentences | Pending sentences | Missing syntax or goal | Unnamed values | Raw IRIs shown |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Official without a store | 108 | 0 | 193 | 22 | 0 | 0 |
| SQLite controls without a store | 14 | 8 | 10 | 0 | 8 | 0 |
| SQLite positive replay with display names | 5 | 8 | 1 | 0 | 0 | 0 |

The labeled replay resolved all 13 scoped lookup calls in its five primary runs. Every observed value retains its incoming A6 identity and scope. Without labels, the text explicitly describes each value as recorded and unnamed. The stored IRI stays available in the original circuit. The four-value control produces four distinct named observations with SQLite. Without display names, its four separate evidence-backed sentences use the same wording. The official arm has 21 repeated sentences within turns. This repetition limits readability despite preserving disposition coverage. The official cases provide no evidence of successful factual realization because their incoming circuits have no A6 observations.

All 127 renamed and reordered replays preserved exact response text. Twelve focused tests passed. The [receipt](receipt.json) contains per-pool counts and provenance.

The live receipt hashes exact displayed text and the typed projection separately. The projection hash uses semantic identities for generated wires and retains their input witnesses, so a change in generated addresses alone leaves it stable. The original [panel receipt](receipts/panel-8ee39cea480f80aaf44bfd2680f12dbd8431ed48a614cdb3ef346f3e1af71578.json) used raw addresses. Two additional provenance joins later changed derived addresses on ten observation-bearing runs. A before-and-after replay confirmed that all 127 texts and normalized projections matched. The packet and its key retain their original digest and receipt binding.

## Independent wording and usefulness review

Luna and Sol each saw only the same masked nine-item packet (SHA-256 `8ee39cea480f80aaf44bfd2680f12dbd8431ed48a614cdb3ef346f3e1af71578`). Seven replies were real outputs. Two deliberately incorrect controls claimed exclusivity or completion of a pending action. Both reviewers rejected both controls on factual fidelity. Neither control is included in the following means.

| Reviewer | Mean English naturalness, 1–5 | Mean helpfulness, 1–5 | Fidelity on seven actual replies |
| --- | ---: | ---: | --- |
| Luna | 3.86 | 3.14 | Six yes, one uncertain |
| Sol | 2.43 | 3.29 | Six yes, one no |

The reviewers agreed about the useful content in the labeled capital, currency and four-language cases. They flagged repetitive output for unresolved goals and unnamed values. Luna questioned whether “recorded” overstated the currency evidence. A6 carries the original recorded graph edge for that result. Sol flagged the reference to “available relation values” on R02 because no observed value was returned for that request. These differences limit what a single subjective score can establish. The panel measures wording against the evidence available to A7 and gives no population-wide success rate. The previously frozen panel receipt remains under [receipts](receipts/).
