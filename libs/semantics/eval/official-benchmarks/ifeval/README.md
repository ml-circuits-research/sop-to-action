# IFEval inputs for native capture

Run from the repository root.

```sh
node libs/semantics/eval/official-benchmarks/ifeval/prepare.mjs
```

The preparer verifies the SHA-256 of the publisher's official 541-input
English release before selection. The release is pinned to revision
`966cd89545d6b6acfd7638bc708b98261ca58e84`. The dataset card declares
Apache License 2.0. The repository keeps the preparer and provenance
rather than a copy of the prompts. [Google IFEval dataset card](https://huggingface.co/datasets/google/IFEval/blob/966cd89545d6b6acfd7638bc708b98261ca58e84/README.md) · [Pinned input artifact](https://huggingface.co/datasets/google/IFEval/resolve/966cd89545d6b6acfd7638bc708b98261ca58e84/ifeval_input_data.jsonl) · [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [Zhou et al., 2023](https://arxiv.org/abs/2311.07911)

| Artifact | SHA-256 |
| --- | --- |
| Official input JSONL | `6a85310ca8ce15eff755aa08a3a4ff931c7e273e7515ebb3c492ea85fd8288f2` |
| Prepared 220-input JSON | `3a7f055feebdddb30178b2d83ee65fc7b6944f6c38f849a45614a2bdb9abea4d` |

The script detects duplicates by NFKC, lowercasing, trimming, and collapsing
whitespace. Prompt values retained in the input JSON preserve the release's
original strings. All 541 release prompts are distinct under this check.
The length policy admits 538 prompts and takes 88 with at most 140 Unicode code
points, 88 from 141 through 230, and 44 from 231 through 512. The selection
prioritizes uncovered and underrepresented instruction tags and breaks ties
with a seeded SHA-256 rank. It covers all 25 official instruction tags. The
chosen prompts range from 53 to 493 code points.

Each row uses the official numeric key prefixed with `ifeval-`, its joined
instruction family names as `category`, and a single source prompt in
`turns`. The cached release is `.cache/official-a2/ifeval-input-release.jsonl`
and the capture input is `.cache/official-a2/ifeval.json`. The preparer uses
official prompts and instruction tags. It makes no requests for reference
answers, generated responses, or parser outcomes. Results on this
length-stratified subset do not constitute a full IFEval score.
