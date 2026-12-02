# Evaluation

Run the production conversation engine on a seeded sample of the checked-in WildChat pool. BrainVSS and SQLite are the defaults.

```sh
npm run eval -- --percent 1 --sample-seed experiment-1
npm run eval -- --pool wildbench-100 --report build/eval/wildbench.json
npm run eval -- --pool fixed --report build/eval/fixed.json
```

WildChat defaults to 1%. Fixed cases and WildBench default to the full pool. `--percent` accepts values greater than zero and up to 100. Each case starts a fresh session. The runner generates a fresh sample seed when omitted and records it for replay. Set `--nlu` to select another installed reader. The command prints a summary. `--report PATH` also saves the selected IDs, input turns, replies and per-turn observations. For comparisons, hold the engine configuration, pool and sample seed constant.

The summary counts turn outcomes, NLU statuses and candidates, stage activations and outputs, available error IDs, machine-check verdicts and reply signals. Missing evidence yields an unscored verdict. Check coverage is the number of turns with at least one scored check.

The [fixed cases](cases/) are scripted multi-turn regressions. The runner reads each `chat.md` and grades supported text checks in its `expected.md`. Source-shard and finding-kind assertions describe a retired evidence format and are reported as unscored. Judge hints remain available for manual review. Independent input fixtures in the diagnostics, intent, mining and rule-induction directories, and the simulated and realistic dialogue modules, remain available for offline analysis. The conversation runner executes only its three named pools.

See the [external corpus notes](external/README.md) for source attribution, sampling and observable checks.

## Reuse a syntax snapshot

```sh
npm run eval -- --pool fixed --nlu hmm-rules --sample-seed regression-1 --record-syntax build/eval/fixed-syntax.json --report build/eval/fixed-live.json
npm run eval -- --replay-syntax build/eval/fixed-syntax.json --report build/eval/fixed-replay.json
```

Recording runs the live reader and saves the selected SOP, NLU status and candidate count for each turn. Replay takes its pool, percentage, sample seed and reader from the snapshot unless supplied explicitly. It checks the current pool manifest and the ordered selected case IDs and turn texts before running. An explicit conflicting option is an error.

Replay skips reader initialization and freezes the NLU output. The current wire program, knowledge index and evaluation checks still execute. Use a live run to measure changes to the reader or its input normalization. The report labels record and replay runs.

Use `npm run eval:rescore -- REPORT.json` to recompute reply checks and signals on saved turns after updating the evaluation criteria. This preserves the original reader, stage and tool outcomes. An abstention counts a delivered missing, unavailable or unsupported result, or a recognizable textual abstention. An ambiguous result is reported separately.

The repository includes a [BrainVSS syntax snapshot](snapshots/wildbench-10.brainvss.json) for ten independently authored WildBench conversations (16 turns, seed `stage-review-v1`). Try `npm run eval -- --replay-syntax eval/snapshots/wildbench-10.brainvss.json` after changing a rule. In one local measurement, recording took 140.15 seconds and replay took 0.18 seconds. Every delivered reply, stage outcome and candidate count matched. All 16 requests were unsupported in this baseline. Use rotating live samples to measure coverage beyond these saved graphs.

## Measured conversation baseline

[Baseline metrics](baseline.json) cover 830 live BrainVSS turns on the source-oriented index before the portable graph expansion. The fixed cases produced 5 found, 11 missing and 324 unsupported outcomes. WildBench produced 160 unsupported outcomes. The 1% WildChat sample produced 1 found, 1 missing and 328 unsupported outcomes. Neither external sample triggered a scorable text check. Structural completion is observable on those turns, while their general answer quality remains unscored. The [domain audit](knowledge/domain-audit.md) measures a separate capability of the portable index using entity identity and sourced graph paths.
