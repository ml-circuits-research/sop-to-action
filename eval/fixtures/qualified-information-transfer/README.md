# Qualified information and paragraph transfer

This audit replays the 69 unchanged turns from the original information panel and a separate 24-turn WildChat-1M panel. The second selector excludes conversations in the original panel, the earlier natural document-production panel, and the `general-transfer-01` and `conversation-transfer-02` 1% samples. It considers first user turns from single- and multi-turn conversations and keeps the original turn text. [WildChat attribution, license and pinned release](../../external/data/WILDCHAT-NOTICE.md).

The selector ranks eligible conversations by SHA-256 of the seed, a NUL separator, and the conversation ID. It assigns paragraph-shaped requests first and qualified-information-shaped requests second. It checks the family patterns in `select.mjs`, caps eligible trimmed length at 180 UTF-16 units for paragraph-shaped requests and 95 units for the qualified family, and deduplicates lowercased prompts after normalizing whitespace. The first 12 from each group form the panel. There were 12 paragraph-shaped and 318 qualified-shaped candidates after filtering. The mechanical group labels identify candidate forms. The human annotations separately identify concrete paragraph and lookup targets, requests with additional requirements, and controls.

`gold.json` gives the independently annotated full subject and literal source span for the new panel. `original.json` uses the original annotations and records the literal source spans where available. It adds multi-sentence controlled facts for the two original plain, one-paragraph requests. Both gold files bind each annotation to the original prompt SHA-256. Extended requests retain their requirements in gold and receive diagnostic counts. Their delivery is unscored. Ambiguity and adjacent-task controls have separate counts. The snapshots fix the reader output on both sides of a replay.

## Oracle

A complete pass requires all of the following.

- The selected label matches the full referent, allowing a determiner where the source supplies one. The nominal and qualification must be reachable from the plan’s governing clause and their verified offsets must cover the annotated source text in order. When the plan carries an explicit constituent proof, the proof must list those same lexical witnesses and the correct owner.
- The request must retain a single governing clause and attributable lexical material on both sides of the target. Paragraphs must also retain their source artifact wrapper.
- The selected reply must link to the executed method, the exact attributed fixture record, and its own realization receipt. Paragraphs must carry a one-paragraph bound, the linked source-excerpt receipt, and the complete opening paragraph as the raw reply. Each span must reconstruct the first paragraph exactly and omit the supplied second paragraph. The decoys expose head-only or qualifier-only retrieval.

The oracle tests inject incorrect clause owners, spliced lexical spans, truncated and shifted excerpts, swapped same-label records, and unrelated render inputs. The evaluation measures evidence use with controlled records. It does not estimate installed-pack coverage or population prevalence.

## Replay

```sh
node eval/fixtures/qualified-information-transfer/select.mjs
node --test eval/fixtures/qualified-information-transfer/oracle.test.mjs
node eval/fixtures/qualified-information-transfer/run.mjs --runtime /path/to/baseline/checkout
node eval/fixtures/qualified-information-transfer/run.mjs
```

The baseline is `92b059e`. `capture.mjs` can regenerate the new reader snapshot when BrainVSS is installed. Preserve the supplied snapshot for comparisons. The new selection SHA-256 is `4b5d253acaddf101f7e4909bafbf8f5fa2c2d9288b94468eef99877562d5bfd0` and its parse SHA-256 is `47af8faf25917368c55fa26b34836585dd10fb6a10d444ec05516f19732efdb6`.

## Paired results

All 93 frozen reader responses reported `ok`.

| Panel and track | Cases | Exact constituent and clause scope, baseline → candidate | Complete sourced delivery, baseline → candidate |
| --- | ---: | ---: | ---: |
| Original bounded lookup | 14 | 7 → 9 | 5 → 7 |
| Original plain paragraph | 2 | 0 → 1 | 0 → 1 |
| New bounded qualified lookup | 3 | 0 → 0 | 0 → 0 |
| New plain paragraph | 1 | 0 → 1 | 0 → 1 |

The original lookup gains were modal requests about the Incredible String Band and soil ecology. The candidate delivered complete fixture paragraphs for religion of Nicaragua and the NBA. The healthcare-in-Nicaragua request remained unsupported on controlled records because there is no independent place evidence for the `in` argument. The portable pack can establish the location but lacks the requested description. All three bounded qualified lookups in the new panel remained unsupported. The new extended request about the importance of construction reached a lookup and returned missing. The original panel had one control that reached lookup and returned missing in both runtimes. None of the seven new controls reached lookup.
