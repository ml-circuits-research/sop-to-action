# External conversation pools

```sh
npm run eval -- --percent 1 --sample-seed experiment-1
npm run eval -- --pool wildbench-100 --report build/eval/wildbench.json
```

The offline WildChat pool includes 20,000 English conversations, with 12,000 single-turn and 8,000 multi-turn cases. Sampling preserves the mix of heuristic task categories and single- and multi-turn conversations through largest-remainder allocation and seeded hash ranks. Keep the manifest, sample seed and dialogue seed fixed to reproduce the selection and session seeds. Different sample seeds can select overlapping cases. [Attribution, license and rebuild](data/WILDCHAT-NOTICE.md), [Manifest and selection statistics](data/wildchat-1m.manifest.json)

WildBench-100 includes 100 cases, 46 of them multi-turn. It retains the source checklist, session ID and category. WildBench draws from WildChat, so report the pools individually. [WildBench dataset and CC BY 4.0 license](https://huggingface.co/datasets/allenai/WildBench), [Pinned source and selection](data/wildbench-100.manifest.json)

The runner sends the original user messages to an independent session per case. A follow-up may refer to something the original assistant said. The original assistant replies and source checklists stay outside the runtime. Python and network access are needed only to rebuild source pools.

The checks cover observable properties such as explicit length or list requirements, JSON validity and exact integer arithmetic. The summary counts passed, failed and unscored checks separately. Signals such as repetition and abstention describe delivered replies. Correctness on open-ended tasks requires reviewing the transcript against the original request.
