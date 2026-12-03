# Official benchmark inputs for A2

The official-benchmark fixtures replay the native A2 semantic stage on input circuits from MT-Bench, IFEval and ARC-Challenge. The [MT-Bench](mtbench/README.md), [IFEval](ifeval/README.md) and [ARC-Challenge](arc/README.md) preparation notes document versions, sampling, attribution and source licenses.

## Current A2 results

On the same frozen A1 circuits, the updated A2 rules yield 135 goal-bearing turns on MT-Bench, 211 on IFEval and 73 on ARC-Challenge (419/480 overall). The 22 missing A1 readings are the same as in the first replay. Among the other 458 turns, 39 still lack a licensed A2 goal. These counts measure hypothesis availability. A composite root preserves its native coordination and leaves activation of its members open. [Updated stage measurements](current.json)

IFEval response constraints recovered from 0/19 to 11/19 on the diagnostic panel. The improvement on the independently frozen 321 complementary requests is smaller, from 0/25 to 3/25. Twenty-two of the 25 independent feature instances still lack an exact match. [Diagnostic panel](ifeval/quality/receipt-expanded.json) · [Transfer panel](ifeval/transfer/result.json)

## First full replay

| Source and receipt | Cases | User turns | Native syntax present | At least one A2 goal | Native syntax present, no goal | More than one goal |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [IFEval](ifeval/receipt.json) | 220 | 220 | 213 | 193 | 20 | 112 |
| [MT-Bench](mtbench/receipt.json) | 80 | 160 | 151 | 119 | 32 | 41 |
| [ARC-Challenge](arc/receipt.json) | 100 | 100 | 94 | 71 | 23 | 23 |
| Total | 400 | 480 | 458 | 383 | 75 | 176 |

Twenty-two requests have no native syntax. Retaining them measures the availability of an A2 input. Among the remaining 458, A2 projects a goal on 383 (83.6%). A goal can still attach to the wrong clause or omit a qualifier. IFEval provides an independent check on that distinction. Across its 220 turns the original stage emitted zero scoped response constraint candidates. The [feature panel](ifeval/quality/README.md) compares two expressible constraints against the publisher's annotations after the stage returns.

One masked Sol review of nine structurally diverse turns judged one adequate, five partial and three misleading. The review covers small nonempty circuits and gives a diagnostic for future changes. [Panel evidence by wire](review/assessment.md)

Only MT-Bench supplies follow-ups. Of its 80 second turns, 71 have an available native first user frame. Four second turns receive at least one historical participant option. Where a follow-up refers to an assistant's previous answer, that answer has no frame in this benchmark input. IFEval and ARC are single-turn controls. No normalised prompt in the new set repeats another new prompt or a prompt in the local fixed, WildBench and WildChat source pools; the check covers exact equality after Unicode, case and whitespace normalisation. Paraphrases may still overlap.

Each case turn has a Markdown file under its pool's `cases/` directory. The file names use the deterministic capture ordinal and the original position within that case. **Context** contains earlier available user circuits from the same case, in order. A missing reading leaves its turn position intact and supplies no context. **Request** contains the current native reading or an explicit missing-syntax marker. **Result** records baseline diagnostic observations for structural checks, root forms, unresolved scope and candidate evidence counts. It contains no official reference result. The artifacts contain native SOP atoms, official IDs, categories and prompt digests. They omit the source prompt as a separate text field, assistant output, raw source spans and answer keys.

From the repository root, replay all three pools using only the checked-in fixtures and receipts.

```sh
npm run eval:a2:official
```

The fixture runner reuses the independent syntax-only and native context audits. It checks that context preserves root identities, outcomes and local options, and that historical options cite earlier user syntax actually supplied by the fixture. Replay reports the current mechanical structural counts and data coverage. Use `--verify-baseline` when you also want to compare the current diagnostics against each saved baseline observation. Official answer quality, compliance and semantic plausibility require separate evaluation.

For a quicker replay, use `--percent 10`. The report includes the random seed. Supply `--seed a2-quick` to repeat a specific selection. Sampling selects whole conversations within each pool, stratified by category and single- or multi-turn shape. The runner verifies the full fixture inventory and evaluates all turns in only the sampled conversations. A full replay checks every turn against the symbolic policy. Use `--verify-baseline` to additionally require historical diagnostic equality.

To reproduce a pool, run its preparer, capture one native reading per turn and regenerate the fixture files.

```sh
node libs/semantics/eval/official-benchmarks/capture.mjs --pool mtbench
node libs/semantics/eval/official-benchmarks/fixtures.mjs --write --pool mtbench
node libs/semantics/eval/official-benchmarks/fixtures.mjs --verify-source --verify-baseline --pool mtbench
node --test libs/semantics/eval/official-benchmarks/fixtures.test.mjs
```

The writer reads the pool's v2 native capture in `.cache/official-a2/` and records the snapshot, prepared input, model, station, reader dependency and runtime identities in the receipt. The source verification checks each fixture's native input against that capture in addition to replaying the semantic checks. The offline replay uses the fixture and receipt digests without opening the capture or downloading upstream data.
