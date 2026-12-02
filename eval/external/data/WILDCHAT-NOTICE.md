# WildChat-1M user-turn sample

This sample contains information from Ai2's WildChat-1M, made available under the Open Data Commons Attribution License 1.0. The notice and terms apply to the database and derived sample. Rights in individual prompts may differ. [Pinned dataset and terms](https://huggingface.co/datasets/allenai/WildChat-1M/tree/7d6490e462285cf85d91eabea0f9a954fbddcd1f) · [ODC Attribution License text](https://huggingface.co/datasets/allenai/WildChat-1M/blob/7d6490e462285cf85d91eabea0f9a954fbddcd1f/LICENSE.md)

Please cite Wenting Zhao, Xiang Ren, Jack Hessel, Claire Cardie, Yejin Choi, and Yuntian Deng, “WildChat: 1M ChatGPT Interaction Logs in the Wild,” ICLR 2024. [Paper](https://openreview.net/forum?id=Bl8u7ZRlbM)

The eight gzip shards contain 20,000 conversations from the upstream train split. Each JSONL item has an `id` derived from the original conversation hash and first user-turn identifier, the original user `turns` in order, and a heuristic `category` based on the opening. The original assistant replies are omitted, so a later prompt can refer to a reply the evaluated system never saw. The labels describe the sample and supply no expected answer.

The importer selects English conversations, excludes upstream redaction or toxicity flags, then screens text for additional personal information and unsafe material. The sample contains no demographic fields, IP hashes, request headers, timestamps, or model identifiers. The text screens are heuristic.

Sampling is deterministic from the pinned source and uses 12,000 single-turn and 8,000 multi-turn conversations. It balances upstream shard, opening length, and opening task label. Normalized conversation and opening checks remove duplicates and limit repeated prefixes. A word-shingle similarity check screens near-duplicate openings. The adjacent manifest records selection counts, exact upstream shard digests, output file sizes, and compressed SHA-256 digests.

Replay uses the checked-in gzip shards offline. To rebuild them with Python 3.12 from the repository root, install the pinned importer dependency into the ignored cache and run the importer. Source Parquet files are verified and stored under `.cache/wildchat-source`.

```sh
PYTHONDONTWRITEBYTECODE=1 python3 -m pip install --target .cache/wildchat-python --no-compile pyarrow==22.0.0
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=.cache/wildchat-python python3 eval/external/import-wildchat.py
```
