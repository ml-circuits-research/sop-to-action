---
id: "syntax_to_plan/source-forms/formatted-source-still-requires-its-exact-partition"
stage: "syntax_to_plan"
family: "source-forms"
origin: "eval/stages/source-form-cases.mjs#syntax_to_plan/source-forms/formatted-source-still-requires-its-exact-partition"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Repeat “clover”. Answer in one word."
@formatted_original tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@formatted_original.result source.scan_result query=$formatted_original turn=$turn.input policy=$source.delimiters.default input_text="Repeat “clover”. Answer in one word." status=verified trailing_gap="" region=$formatted_original.region.0 item=$formatted_original.item.0 item=$formatted_original.item.1 item=$formatted_original.item.2 item=$formatted_original.item.3 item=$formatted_original.item.4 item=$formatted_original.item.5 item=$formatted_original.item.6 item=$formatted_original.item.7
@formatted_original.region.0 source.literal_region query=$formatted_original turn=$turn.input policy=$source.delimiters.default result=$formatted_original.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover"
@formatted_original.item.0 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=0 kind=word start=0 end=6 text="Repeat" gap=""
@formatted_original.item.1 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=1 kind=literal start=7 end=15 gap=" " region=$formatted_original.region.0
@formatted_original.item.2 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=2 kind=punct start=15 end=16 text="." gap=""
@formatted_original.item.3 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=3 kind=word start=17 end=23 text="Answer" gap=" "
@formatted_original.item.4 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=4 kind=word start=24 end=26 text="in" gap=" "
@formatted_original.item.5 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=5 kind=word start=27 end=30 text="one" gap=" "
@formatted_original.item.6 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=6 kind=word start=31 end=35 text="word" gap=" "
@formatted_original.item.7 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=7 kind=punct start=35 end=36 text="." gap=""
@receipt.formatted_original exec.receipt activation=formatted_original scope=source_analysis operation=tool.scan_source writes=formatted_original.result writes=formatted_original.region.0 writes=formatted_original.item.0 writes=formatted_original.item.1 writes=formatted_original.item.2 writes=formatted_original.item.3 writes=formatted_original.item.4 writes=formatted_original.item.5 writes=formatted_original.item.6 writes=formatted_original.item.7
@formatted_fresh tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@formatted_fresh.result source.scan_result query=$formatted_fresh turn=$turn.input policy=$source.delimiters.default input_text="Repeat “clover”. Answer in one word." status=verified trailing_gap="" region=$formatted_fresh.region.0 item=$formatted_fresh.item.0 item=$formatted_fresh.item.1 item=$formatted_fresh.item.2 item=$formatted_fresh.item.3 item=$formatted_fresh.item.4 item=$formatted_fresh.item.5 item=$formatted_fresh.item.6 item=$formatted_fresh.item.7
@formatted_fresh.region.0 source.literal_region query=$formatted_fresh turn=$turn.input policy=$source.delimiters.default result=$formatted_fresh.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover"
@formatted_fresh.item.0 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=0 kind=word start=0 end=6 text="Repeat" gap=""
@formatted_fresh.item.1 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=1 kind=literal start=7 end=15 gap=" " region=$formatted_fresh.region.0
@formatted_fresh.item.2 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=2 kind=punct start=15 end=16 text="." gap=""
@formatted_fresh.item.3 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=3 kind=word start=17 end=23 text="Answer" gap=" "
@formatted_fresh.item.4 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=4 kind=word start=24 end=26 text="in" gap=" "
@formatted_fresh.item.5 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=5 kind=word start=27 end=30 text="one" gap=" "
@formatted_fresh.item.6 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=6 kind=word start=31 end=35 text="word" gap=" "
@formatted_fresh.item.7 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=7 kind=punct start=35 end=36 text="." gap=""
@receipt.formatted_fresh exec.receipt activation=formatted_fresh scope=expression_analysis operation=tool.scan_source writes=formatted_fresh.result writes=formatted_fresh.region.0 writes=formatted_fresh.item.0 writes=formatted_fresh.item.1 writes=formatted_fresh.item.2 writes=formatted_fresh.item.3 writes=formatted_fresh.item.4 writes=formatted_fresh.item.5 writes=formatted_fresh.item.6 writes=formatted_fresh.item.7
@obligation sem.source_answer_obligation turn=$turn.input result=$formatted_original.result policy=$source.reply.standard kind=$answer.kind.word content_last=$formatted_original.item.1 separator=$formatted_original.item.2 item=$formatted_original.item.3 item=$formatted_original.item.4 item=$formatted_original.item.5 item=$formatted_original.item.6 item=$formatted_original.item.7
@application sem.source_application turn=$turn.input result=$formatted_original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$formatted_original.region.0 obligation=$obligation
@seal ground.source_tape_seal turn=$turn.input result=$formatted_original.result recheck=$formatted_fresh.result query=$formatted_original input=$turn.input input=$source.delimiters.default policy=$source.delimiters.default input_text="Repeat “clover”. Answer in one word." trailing_gap="" region=$formatted_original.region.0 item=$formatted_original.item.0 item=$formatted_original.item.1 item=$formatted_original.item.2 item=$formatted_original.item.3 item=$formatted_original.item.4 item=$formatted_original.item.5 item=$formatted_original.item.6 item=$formatted_original.item.7
@seal.formatted_original.region.0 ground.source_region_seal query=$formatted_original turn=$turn.input policy=$source.delimiters.default result=$formatted_original.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover" origin=$formatted_original.region.0
@seal.formatted_original.item.0 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=0 kind=word start=0 end=6 text="Repeat" gap="" origin=$formatted_original.item.0
@seal.formatted_original.item.1 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=1 kind=literal start=7 end=15 gap=" " region=$formatted_original.region.0 origin=$formatted_original.item.1
@seal.formatted_original.item.2 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=2 kind=punct start=15 end=16 text="." gap="" origin=$formatted_original.item.2
@seal.formatted_original.item.3 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=3 kind=word start=17 end=23 text="Answer" gap=" " origin=$formatted_original.item.3
@seal.formatted_original.item.4 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=4 kind=word start=24 end=26 text="in" gap=" " origin=$formatted_original.item.4
@seal.formatted_original.item.5 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=5 kind=word start=27 end=30 text="one" gap=" " origin=$formatted_original.item.5
@seal.formatted_original.item.6 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=6 kind=word start=31 end=35 text="word" gap=" " origin=$formatted_original.item.6
@seal.formatted_original.item.7 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=7 kind=punct start=35 end=36 text="." gap="" origin=$formatted_original.item.7
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input source_application=$application source_seal=$seal source_first=$formatted_original.region.0 mode=repeat text="clover"
```
