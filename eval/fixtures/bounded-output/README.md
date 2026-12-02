# Exact sentence bounds

The authored panel freezes 11 exact story requests, one maximum request and 12 controls. It varies where the count appears, numeric spelling, topic and actor modifiers, directed request form, ambiguity, quoted text, conflicting counts and adjacent tasks. It was frozen before candidate inspection. Every turn starts a fresh session. Both replays use the same captured BrainVSS syntax and portable SQLite pack.

A delivery earns credit only with exactly one artifact-bound sentence requirement matching the gold count, a substantive story reply with a matching independent English sentence count, requested literal subject/name evidence where predeclared, and ordered delivery of every clause from verified events. The oracle uses ICU English sentence segmentation. It separately replays action prerequisites and state transitions, checks the result, actor and bound links, and verifies the final reply receipt and ordered fragments. Topic and name checks are lexical. Aesthetics, broad relevance and naturalness are unscored. Extra or missing clauses fail verification. A verified count-infeasible disposition requires a real state plan with a requested count outside the range its clauses and clause-per-sentence policy allow. A verified unplanned disposition has a grounded bound but lacks a successful state result. Both are counted as non-deliveries. Controls measure false activation, including use of story execution when the prompt does not license it. Generic unsupported replies earn zero delivery credit.

| Authored exact (11) | Pinned baseline `3abd349` | Candidate |
| --- | ---: | ---: |
| Correctly grounded | 0 | 6 |
| Exact, verified deliveries | 0 | 4 |
| Verified grounded without a plan | 0 | 1 |
| Verified plan with infeasible count | 0 | 1 |
| Generic unsupported | 11 | 5 |

The named traveler request delivered seven clauses in four sentences. The 99-sentence request was infeasible for its five-clause plan. The one-sentence and zero-sentence requests both received generic unsupported replies. The maximum request remained unsupported and neither runtime falsely activated on the 12 controls.

## Independent natural transfer

The frozen selector searches the repository's 20,000-conversation English WildChat subset for one explicit count phrase on a leading writing directive of at most 300 characters. It includes several kinds of writing, selects without reference to topic or runtime output, chooses at most one turn per conversation and caps the stratified sample at 48. It excludes both reserved 200-conversation cohorts and the earlier 64 fiction conversations. This leaves 19,536 conversations and 33,132 turns. The detector found 21 turns across 15 conversations and selected all 15 conversations. All selected counts were exact and two turns mentioned “story” or “tale.” The detector favors short, explicit English and may miss many paraphrases or admit intents extending beyond a single obligation. The frequency applies to this screen and pool.

Both versions returned generic unsupported on all 15 turns, including the two literal story or tale requests. Both correctly grounded 0/15 bounds and delivered 0/15 verified artifacts. This small broad sample gives no external transfer gain. External topic relevance has no gold annotation. All 39 authored and natural turns had successful reader capture. Natural texts and syntax stay in the ignored cache.

## Reproduce

Run from the repository root. The authored snapshot is included. External replay requires the project's WildChat pool and the previous fiction evaluation's `.cache/fiction-wildchat-transfer/before.json` report. That report is the `--replay before` artifact of [the earlier external fiction runner](../fiction-transfer/external.mjs). The selector verifies its manifest and ID digest before applying the exclusion.

```sh
base=$(mktemp -d .cache/bounded-output-3abd349.XXXXXX)
mkdir "$base/sop-to-action"
git archive 3abd349 | tar -x -C "$base/sop-to-action"
ln -s "$(realpath ../soplang-nlu)" "$base/soplang-nlu"

node --test eval/fixtures/bounded-output/oracle.test.mjs
node eval/fixtures/bounded-output/run.mjs --runtime-dir "$base/sop-to-action" --out before-authored
node eval/fixtures/bounded-output/run.mjs --out after-authored

node eval/fixtures/bounded-output/selection.mjs
node eval/fixtures/bounded-output/run.mjs --external --record
node eval/fixtures/bounded-output/run.mjs --external --runtime-dir "$base/sop-to-action" --out before-external
node eval/fixtures/bounded-output/run.mjs --external --out after-external
```

Run external recording once against the real BrainVSS reader, then reuse its snapshot for both replays. `--out` saves machine-readable results under `.cache/bounded-output/`. The external selection digest is `2a6be42e2e5965694613224f03cc4c15af585f428927036c0f474aba6c851acc`.
