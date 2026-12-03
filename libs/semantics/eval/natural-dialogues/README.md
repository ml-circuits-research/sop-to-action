# Native dialogue archive

The native registry has 631 distinct conversations and 1,358 user frames.
It stores a pool and case ID, then ordered pairs of original message position
and saved formalizer SOP. A null SOP marks a recorded empty reading. There are
1,334 saved readings and 24 null readings. Original user messages, assistant
responses, and previous stage outputs are absent. The lexical fields inside
the formalizer's syntax remain available as typed SOP.

| Pool | Conversations | User frames |
| --- | ---: | ---: |
| Fixed | 27 | 340 |
| WildBench | 10 | 16 |
| WildChat | 594 | 1,002 |
| Total | 631 | 1,358 |

From the repository root:

```sh
node libs/semantics/eval/natural-dialogues/native-inputs.mjs --verify
node libs/semantics/eval/syntax-only/run.mjs
node libs/semantics/eval/syntax-only/run.mjs --percent 10 --seed native-gate-a
node libs/semantics/eval/syntax-only/run.mjs --percent 10
```

The last two commands select whole conversations, stratified by pool and
single- or multi-turn length. Omitting the seed for a partial sample generates
and reports one. Supply the reported seed to repeat that selection. The
native-session gate also accepts `--percent` and `--seed`. It uses consecutive
user-reading positions for its user-only session buffer. The archive itself
preserves original message positions, including gaps for assistant turns.

The read path validates the native archive checksum, shape, unique conversation
IDs, frame positions and native vocabulary against the [manifest](native-frames.json).
The separate `--verify` path rebuilds the projection in memory from the
historical pack, verifies its input and parse checksums, and compares both
the bytes and the manifest. When the same conversation appears in multiple
captures, the first wins in this order: fixed, WildBench, WildChat first sample,
WildChat second sample, fresh.

| Artifact | SHA-256 |
| --- | --- |
| Native archive `native-frames.json.gz` | `111796b4242ad7bd8d56500e6b02cfb147106818c86a1bfb1ddfd6768845c0f5` |
| Historical archive compressed | `1421814177721ea5f9a15a94f1069cd56456cac230a77997d37f4b802c866658` |
| Historical archive uncompressed | `98e8ca79c056c57ff0e042be3ef123ff4e0f32297758ef360946a06b8c932b71` |

The `--build` command regenerates the native archive and its manifest.
Historical diagnostics that need original source or archived stage output have
a separate loader in `inputs.mjs`.
