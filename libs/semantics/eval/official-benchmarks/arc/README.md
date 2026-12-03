# AllenAI ARC-Challenge

This sample uses the English ARC-Challenge test split from AllenAI's official dataset repository at revision `210d026faf9955653af8916fad021475a3f00453`. The dataset is attributed to Peter Clark, Isaac Cowhey, Oren Etzioni, Tushar Khot, Ashish Sabharwal, Carissa Schoenick and Oyvind Tafjord. Its pinned dataset card identifies the license as CC BY-SA 4.0. Keep that attribution and license when redistributing an adapted prompt set. [Official benchmark paper](https://arxiv.org/abs/1803.05457) · [Pinned test artifact](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/ARC-Challenge/test-00000-of-00001.parquet) · [Pinned dataset card](https://huggingface.co/datasets/allenai/ai2_arc/blob/210d026faf9955653af8916fad021475a3f00453/README.md) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

The converter ranks official IDs with the SHA-256 seed `official-a2-arc-challenge-test-v1`, retains the highest-ranked occurrence of each normalized question stem, and selects 20 questions from each of five local strata. Stem keyword counts assign questions to Earth and space, life science, matter and chemistry, physical science, or other science. These are broad sampling strata rather than official topic labels. The sample is designed for topical breadth rather than estimating full-split performance.

Each case retains the original ID, question stem and all original multiple-choice labels and option texts in source order. The converter reads only the ID, question and choice columns, then joins the question and its options into one prompt. The benchmark answer key is excluded from the A2 input and plays no role in selection.

From the repository root, run:

```sh
uv run --python 3.12 --no-project --with pyarrow==19.0.1 python \
  libs/semantics/eval/official-benchmarks/arc/prepare.py
```

The script verifies the pinned Parquet checksum and its 1,172 test rows before writing `.cache/official-a2/arc.json`. Add `--source /path/to/test.parquet` to convert an existing copy.

| Artifact | SHA-256 |
|---|---|
| Official test Parquet | `62f03257e737aed263f55c6abf87c7bb0028a44a6bdd2a26eb1279eb42c1d1e9` |
| Official dataset card | `4a293e352253d771604725c978adcea71ee6504e89ed40e1cb0024ecafa9b37e` |
| Prepared prompt-only JSON | `7179e745b6b46e9d7635f5915d52b266709d67bd9913d94158c4ac87a002f341` |
