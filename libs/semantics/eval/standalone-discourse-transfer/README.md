# Standalone discourse transfer

The frozen panel contains 45 English turns. Five development cases and 40 heldout cases are separated by conversation. The heldout split contains 19 standalone social positives, 19 non-social controls, and two mixed-social controls. Across both splits, 31 turns come from the repository’s fixed benchmark and licensed WildChat sample. The other 14 are authored. No unambiguous standalone farewell was found in the short candidate pool, so the five farewell positives are authored and should be read as a separate source stratum.

[Corpus attribution and terms](../../../../eval/external/data/WILDCHAT-NOTICE.md) · [Panel IDs and independent intent labels](panel.mjs) · [Frozen syntax](syntax.json) · [Paired receipts](results.json)

The panel refers to the repository sample by conversation and turn ID. It does not contain a second copy of the source conversations. Most source turns are evaluated in isolation. Two fixed development cases replay their complete preceding user turns. The frozen syntax is the derived form used by the replay.

## Replay

The experiment presets load the standalone discourse rule and context worlds against the shared stage signatures. Run the five isolated semantic cards from the repository root with the composite preset.

```sh
node libs/semantics/eval/standalone-discourse-transfer/run-stage.mjs
```

The historical conversation panel and original integration tests use explicit experiment presets.

```sh
node libs/semantics/eval/standalone-discourse-transfer/run.mjs primary --check
node libs/semantics/eval/standalone-discourse-transfer/run.mjs alternative --check
node libs/semantics/eval/standalone-discourse-transfer/run.mjs composite --check
node --test libs/semantics/eval/standalone-discourse-transfer/discourse*.test.mjs
```

Run from the repository root with the portable knowledge pack available. Each strategy uses the same saved BrainVSS syntax. Baseline revision `5bdc3b3e74c9e2051aab55b78519f60398648a89` captured the BrainVSS reads live before candidate production. BrainVSS reported `v10-ka-c6-slim`, SHA-256 `454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`. The receipt lists the immutable parse digests and per-case outcomes. The executable compares the deepest verified boundary and whether an out-of-scope turn acquired a social act, goal, or reply. No model judge is called.

## Paired result

| BrainVSS heldout | Baseline | Primary | Source-only alternative | Composite experiment |
| --- | ---: | ---: | ---: | ---: |
| Delivered standalone positives | 0/19 | 4/19 | 10/19 | 10/19 |

The composite verified 5/7 heldout greetings, 3/8 gratitudes, and 2/4 farewells. Every delivered primary case retained its exact typed semantic attributes under the composite. Six additional cases used raw-surface fallback. Across all twenty non-social and two mixed-social controls, each candidate kept the original public reply and outcome. None emitted a social act or goal on these controls. The proof checks tie the raw surface and licensed lexeme to the semantic act, plan, native template receipt, and actual reply. Unresolved vocatives, longer thanks and farewells remain visible in the denominator.

One heldout greeting is also in the separate 1,368-turn regression replay. It is a shared evidence point, so the two cohorts do not provide independent confirmation of that case.

In a separate historical regression replay, selecting the composite experiment raised complete turns from 46 to 49 out of 1,368. All three public changes were social replies.
