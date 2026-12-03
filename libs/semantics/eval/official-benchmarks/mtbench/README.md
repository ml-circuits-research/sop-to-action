# LMSYS MT-Bench

This input uses all 80 questions from the official LMSYS artifact at FastChat commit `b494d0c6b4e7935f1764f8439e75da3e66beccc7`. Each of its eight categories contributes ten questions. Each question becomes one case with both original user turns in order. The converter keeps the benchmark question ID and category and emits only prompt turns. A2 can therefore inspect the intended follow-up in its supplied user-turn context. This input contains no generated assistant turns, model answers, judge judgments or reference answers.

The pinned FastChat repository carries the Apache License 2.0, with no separate license file in the question directory. Attribute the benchmark to Zheng et al. and LMSYS when reusing this material. [Official benchmark paper](https://arxiv.org/abs/2306.05685) · [Pinned question artifact](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/fastchat/llm_judge/data/mt_bench/question.jsonl) · [Pinned repository license](https://github.com/lm-sys/FastChat/blob/b494d0c6b4e7935f1764f8439e75da3e66beccc7/LICENSE)

From the repository root, run:

```sh
python3 libs/semantics/eval/official-benchmarks/mtbench/prepare.py
```

The command downloads the pinned input and verifies its SHA-256 before producing `.cache/official-a2/mtbench.json`. Add `--source /path/to/question.jsonl` to convert an existing copy. The script requires only the Python standard library. It preserves prompt whitespace and checks for empty turns, duplicate task IDs and duplicate normalized two-turn tasks.

| Artifact | SHA-256 |
|---|---|
| Official question JSONL | `119565adbab82227089cefdb44c8d7e2cf04dc0a0ec233634c82e7d4e2a944f7` |
| Official repository LICENSE | `c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4` |
| Prepared prompt-only JSON | `5259fe78ce976c845af9a6e57d65ac352bf88084631de52eacf5501c8568ab72` |
