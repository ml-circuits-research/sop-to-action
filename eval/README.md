# Evaluation

Run the production conversation engine on a seeded sample of the checked-in WildChat pool. BrainVSS and SQLite are the defaults.

```sh
npm run eval -- --percent 1 --sample-seed experiment-1
npm run eval -- --pool wildbench-100 --report build/eval/wildbench.json
npm run eval -- --pool fixed --report build/eval/fixed.json
```

WildChat defaults to 1%. Fixed cases and WildBench default to the full pool. `--percent` accepts values greater than zero and up to 100. Each case starts a fresh session. The runner generates a fresh sample seed when omitted and records it for replay. Set `--seed` to change the dialogue seeds and `--nlu` to select another installed reader. The command prints a summary. `--report PATH` also saves the selected IDs, input turns, replies and per-turn observations. For comparisons, hold the engine configuration, pool, sample seed and dialogue seed constant.

The summary counts turn outcomes, NLU statuses and candidates, stage activations and outputs, available error IDs, machine-check verdicts and reply signals. Missing evidence yields an unscored verdict. Check coverage is the number of turns with at least one scored check.

The [fixed cases](cases/) are scripted multi-turn regressions. The runner reads each `chat.md` and grades supported text checks in its `expected.md`. Source-shard and finding-kind assertions describe a retired evidence format and are reported as unscored. Judge hints remain available for manual review. Independent input fixtures in the diagnostics, intent, mining and rule-induction directories, and the simulated and realistic dialogue modules, remain available for offline analysis. The conversation runner executes only its three named pools.

See the [external corpus notes](external/README.md) for source attribution, sampling and observable checks.
