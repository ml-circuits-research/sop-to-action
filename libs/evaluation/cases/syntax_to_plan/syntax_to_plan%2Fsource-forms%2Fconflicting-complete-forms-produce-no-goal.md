---
id: "syntax_to_plan/source-forms/conflicting-complete-forms-produce-no-goal"
stage: "syntax_to_plan"
family: "source-forms"
origin: "eval/stages/source-form-cases.mjs#syntax_to_plan/source-forms/conflicting-complete-forms-produce-no-goal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Repeat “clover”."
@original tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@original.result source.scan_result query=$original turn=$turn.input policy=$source.delimiters.default input_text="Repeat “clover”." status=verified trailing_gap="" region=$original.region.0 item=$original.item.0 item=$original.item.1 item=$original.item.2
@original.region.0 source.literal_region query=$original turn=$turn.input policy=$source.delimiters.default result=$original.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover"
@original.item.0 source.item query=$original turn=$turn.input result=$original.result index=0 kind=word start=0 end=6 text="Repeat" gap=""
@original.item.1 source.item query=$original turn=$turn.input result=$original.result index=1 kind=literal start=7 end=15 gap=" " region=$original.region.0
@original.item.2 source.item query=$original turn=$turn.input result=$original.result index=2 kind=punct start=15 end=16 text="." gap=""
@receipt.original exec.receipt activation=original scope=source_analysis operation=tool.scan_source writes=original.result writes=original.region.0 writes=original.item.0 writes=original.item.1 writes=original.item.2
@fresh tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@fresh.result source.scan_result query=$fresh turn=$turn.input policy=$source.delimiters.default input_text="Repeat “clover”." status=verified trailing_gap="" region=$fresh.region.0 item=$fresh.item.0 item=$fresh.item.1 item=$fresh.item.2
@fresh.region.0 source.literal_region query=$fresh turn=$turn.input policy=$source.delimiters.default result=$fresh.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover"
@fresh.item.0 source.item query=$fresh turn=$turn.input result=$fresh.result index=0 kind=word start=0 end=6 text="Repeat" gap=""
@fresh.item.1 source.item query=$fresh turn=$turn.input result=$fresh.result index=1 kind=literal start=7 end=15 gap=" " region=$fresh.region.0
@fresh.item.2 source.item query=$fresh turn=$turn.input result=$fresh.result index=2 kind=punct start=15 end=16 text="." gap=""
@receipt.fresh exec.receipt activation=fresh scope=expression_analysis operation=tool.scan_source writes=fresh.result writes=fresh.region.0 writes=fresh.item.0 writes=fresh.item.1 writes=fresh.item.2
@application sem.source_application turn=$turn.input result=$original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$original.region.0
@seal ground.source_tape_seal turn=$turn.input result=$original.result recheck=$fresh.result query=$original input=$turn.input input=$source.delimiters.default policy=$source.delimiters.default input_text="Repeat “clover”." trailing_gap="" region=$original.region.0 item=$original.item.0 item=$original.item.1 item=$original.item.2
@seal.original.region.0 ground.source_region_seal query=$original turn=$turn.input policy=$source.delimiters.default result=$original.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover" origin=$original.region.0
@seal.original.item.0 ground.source_item_seal query=$original turn=$turn.input result=$original.result index=0 kind=word start=0 end=6 text="Repeat" gap="" origin=$original.item.0
@seal.original.item.1 ground.source_item_seal query=$original turn=$turn.input result=$original.result index=1 kind=literal start=7 end=15 gap=" " region=$original.region.0 origin=$original.item.1
@seal.original.item.2 ground.source_item_seal query=$original turn=$turn.input result=$original.result index=2 kind=punct start=15 end=16 text="." gap="" origin=$original.item.2
@other.map sem.action_port_map family=text operation=reverse first=$action.repeat.payload
@other.frame sem.action_frame verb="repeat" object=$action.repeat.payload mapping=$other.map layout_policy=$action.layout.default
@other.form sem.source_form frame=$other.frame slot=$source.slot.command slot=$source.slot.object slot=$source.slot.terminal
@other.application sem.source_application turn=$turn.input result=$original.result form=$other.form frame=$other.frame mapping=$other.map operation=reverse first=$original.region.0
```

## Result

### Variant 1

```sop
# empty
```
