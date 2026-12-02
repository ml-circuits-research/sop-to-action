# Source-reference transfer

This authored panel contains 15 unseen requests with ordinary references to supplied material. Six ask for summaries with a stated sentence budget, four ask for contraction expansion or formal rewriting, one asks for shortening, and four are adjacent controls. The prompts and gold were frozen independently before examining candidate rules or outputs. BrainVSS was called once against an isolated archive of baseline `21bb80c`. Both runtimes replay the bundled syntax. The 22-case [supplied-text transfer panel](../supplied-text-transfer/README.md) runs separately with its existing frozen syntax and scorer. No source-envelope projection changed across either panel.

A positive earns credit for its raw reply, an execution and realization trace linked to the exact supplied source, and the case's predeclared fact and structure constraints. A bounded summary must also show the requested exact sentence budget in the extraction selection. Exact sentences or predeclared faithful renderings make the result a conservative lower bound. Controls fail when a tool consumes a passage for an unrequested supplied-text operation. Reader failures remain unscored. The runner records emitted stage types and per-case source and plan flags, which diagnose progress without awarding delivery credit.

## Results

| Panel | Measure | Baseline `21bb80c` | Candidate `2aca2e2` |
| --- | --- | ---: | ---: |
| New panel | Exact source among scored positives | 10/10 | 10/10 |
| New panel | Edit or extraction plans among scored positives | 2/10 | 2/10 |
| New panel | Verified delivery among scored positives | 1/10 | 1/10 |
| New panel | Controls avoiding passage-consuming tools | 3/3 | 3/3 |
| Original panel | Verified delivery among scored positives | 1/14 | 1/14 |
| Original panel | Controls avoiding passage-consuming tools | 7/7 | 7/7 |

One positive and one control were reader-unscored in the new panel. One positive was reader-unscored in the original panel. All new per-case verdicts and recorded stage outputs matched. [Per-case results and stage output types](results.json).

On the new panel, eight of ten admitted positives stopped at planning even though semantics emitted `sem.supplied_directive`. The frozen graphs for `harbour-note`, `minutes-excerpt`, and `expand-reminder` place `below` or `excerpt` on the governing clause as modifiers that the planning rules do not permit. Three other summary objects use the heads `account`, `item`, or `bulletin`, which the source noun vocabulary does not cover. The formal-account request has both the uncovered noun and a clause modifier. The shortening request has two clause modifiers, `excerpt` and `shorter`, which do not satisfy the positive concision frame. The two planned edits resulted in one verified expansion and one unchanged reply.

On the original panel, one admitted summary gained an extraction plan and returned a source sentence about the wall chart. It omitted the required fact about the pump order and received zero delivery credit. All other per-case verdicts matched.

## Replay

Run from the repository root with the repository's standard adjacent `soplang-nlu` checkout. The bundled syntax is sufficient for offline replay.

```sh
node --test eval/fixtures/source-roles-transfer/oracle.test.mjs
node eval/fixtures/source-roles-transfer/run.mjs
node eval/fixtures/supplied-text-transfer/run.mjs
```

To reproduce the baseline inside an isolated repository-local archive, use the following commands from the repository root.

```sh
mkdir -p .cache/source-roles-transfer/archive/sop-to-action
git archive 21bb80c | tar -x -C .cache/source-roles-transfer/archive/sop-to-action
ln -s "$(realpath ../soplang-nlu)" .cache/source-roles-transfer/archive/soplang-nlu
node eval/fixtures/source-roles-transfer/run.mjs .cache/source-roles-transfer/archive/sop-to-action
node eval/fixtures/supplied-text-transfer/run.mjs .cache/source-roles-transfer/archive/sop-to-action
```

The new panel gold SHA-256 is `016ce0c6c979c110185a42a3d748d60332ddd33b21783393f0a624e033d5f3c4` and the parse SHA-256 is `846c7c25cbe8231aadecdcab3dac302c7f75cd9e99f3e4d5794b0675fa0c356e`. The optional `capture.mjs RUNTIME` records fresh syntax into the ignored cache. Preserve `brainvss.json` for paired comparisons.
