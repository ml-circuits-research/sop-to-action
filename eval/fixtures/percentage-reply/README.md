# Percentage replies with numerical-only instructions

This authored panel freezes 22 independent cases. Eleven explicitly request a bare numerical percentage result, three are ordinary arithmetic controls, and eight require abstention under the capability tested here. The abstention cases exercise obligations outside the supported percentage-of and numeric-only grammar, including rounding, units, explanation, and additional calculations. They do not measure whether a future solver could correctly satisfy those requirements.

The oracle verifies a single signed decimal response by exact rational equality and follows its source to the arithmetic result. Equivalent finite decimal spellings, including trailing decimal zeros and Unicode minus, receive credit. Prose, repeated values, units, whitespace, and code formatting fail the numeric format check. Abstention requires the unsupported delivery and zero arithmetic or unrelated lookup/transform calls. Grounded presentation is reported separately.

Gold was frozen before candidate evaluation. The BrainVSS replay was recorded with runtime `aac2c56` and sibling reader revision `1f0a0b3d3e79519b5983eab7f3f1b1571eef9a00`. Both runtimes consume the same verified replay, in original case order. All 22 inputs produced admitted syntax. The cases are authored controls and do not estimate natural request frequency.

| Artifact | SHA-256 |
| --- | --- |
| `cases.json` | `ba93621024e27c0f154c761581b2873dfb58f0aea0b0cfdbcd433324ad2f1bd0` |
| `brainvss.json` | `c1a384c60eccec5f40241c4192420546b7ac9f8431585bee555b9d76946f3ddd` |

| Cohort | Baseline `aac2c56` | Reply-format candidate |
| --- | ---: | ---: |
| Bare percentage | 4 / 11 | 4 / 11 |
| Plain arithmetic | 3 / 3 | 3 / 3 |
| Abstention control | 8 / 8 | 8 / 8 |

The candidate retained the baseline verdict on every case. Its earlier strict form lost the signed-base and nested-expression cases, which passed again after compatibility handling was added. The panel showed no transfer gain for other bare-number instructions.

Run from the repository root.

```sh
node --test eval/fixtures/percentage-reply/oracle.test.mjs
node eval/fixtures/percentage-reply/run.mjs

mkdir -p .cache
baseline=$(mktemp -d .cache/percentage-baseline.XXXXXX)
mkdir "$baseline/sop-to-action"
git archive aac2c56 | tar -x -C "$baseline/sop-to-action"
node eval/fixtures/percentage-reply/run.mjs --runtime "$baseline/sop-to-action"
```

Replay requires no reader service. To regenerate the fixture using the local sibling reader, first link it into the baseline directory and run the recorder against the baseline. This replaces the checked-in replay and is unnecessary for comparison.
