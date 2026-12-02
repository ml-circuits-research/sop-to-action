# English conversations from independent sources

The regular chat evaluation runs the public wire engine on the hand-checked regression cases and a fresh stratified **1% sample of 20,000 WildChat conversations**. An unfiltered `--strategies all` run uses the same sample seed for the wire and ensemble comparison. A targeted regression command runs the requested cases. Use the external command for another sample size, seed, or strategy.

```sh
npm run eval:chat
npm run eval:chat -- --no-external
npm run eval:external -- --percent 1 --sample-seed experiment-1
npm run eval:external -- --percent 10 --sample-seed experiment-1
npm run eval:external -- --pool wildbench-100
```

The rotating sample covers ten heuristic task categories, including writing, revision, arithmetic/logic and factual questions. Selection preserves the pool proportions for category and number of turns (one versus several), using largest-remainder allocation and a seeded hash order. Samples from different runs may overlap. Each dialogue starts with an independent session whose seed depends on its source ID and chat seed. To compare two revisions, keep the corpus manifest, sample seed, chat seed, NLU and strategy fixed. The compressed transcript records these values, the selected IDs, and every delivered reply. Full runs save a Markdown report plus gzip JSON in this directory. Use `--no-write` for probes.

The offline pool contains original short English user messages from [WildChat](https://huggingface.co/datasets/allenai/WildChat-1M). There are 12,000 single-turn and 8,000 multi-turn conversations. The import balances task, opening length, and source shard, and rejects normalized duplicate conversations, repeated openings, and close opening variants. Later follow-ups and common phrases can recur. The source labels, filters and length bounds make this a study of that selected population. [Attribution, license and rebuild](data/WILDCHAT-NOTICE.md) · [Manifest and selection statistics](data/wildchat-1m.manifest.json)

The fixed **WildBench-100** pool has 100 independently authored evaluation items, including 46 multi-turn conversations. Each retains the original final-turn checklist in `rubric`, the original session ID and source category. The original checklists are available to an optional reviewer. They are never supplied to Olivaw or treated as machine-scored answers. WildBench draws from WildChat, so the two scores should be reported individually. [WildBench dataset and CC BY 4.0 license](https://huggingface.co/datasets/allenai/WildBench) · [Pinned source, attribution, selection and limits](data/wildbench-100.manifest.json)

Both sets replay the original user messages in sequence. Later questions may refer to a detail in the source assistant's reply that Olivaw never produced. Such a turn can reveal difficulty recovering context, but its source rubric may cease to apply. No upstream assistant replies, checklists or example IDs enter the chat runtime. Runtime needs the committed gzip files only. Python and network access are optional tools for rebuilding the pinned data.

## Measurement

Fluency, topical coherence, repetition and the naturalness proxy reuse the fixed-case scorer. Additional indicators score a limited set of independently verifiable output requirements such as an explicit length bound, valid JSON, or a self-contained arithmetic result. The report shows the scored denominator, unscored requirements, and the number of turns with any measured requirement. A format success establishes that format property only. Abstentions and repeated answers are counted separately. A high proxy score or an empty error count cannot establish semantic correctness. An unmarked requested list may be written in continuous prose and is therefore unscored by the list-count checker.

These external corpora belong to evaluation. Keep policy changes motivated by actual graph contracts, and distinguish a repair on a known regression from transfer measured on a new sample.
