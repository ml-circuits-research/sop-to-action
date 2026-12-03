---
id: "expression_validation/source-independent-recheck/astral-outside-geometry"
stage: "expression_validation"
family: "source-independent-recheck"
origin: "independent contract fixture: source-independent-recheck"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@original tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default
@original.result source.scan_result query=$original turn=$turn policy=$source.delimiters.default status=verified input_text="🫖 say “🦉”‼" region=$original.region.0 item=$original.item.0 item=$original.item.1 item=$original.item.2 item=$original.item.3 trailing_gap=""
@original.region.0 source.literal_region query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=7 container_end=11 start=8 end=10 text="🦉"
@original.item.0 source.item query=$original turn=$turn result=$original.result index=0 kind=punct start=0 end=2 gap="" text="🫖"
@original.item.1 source.item query=$original turn=$turn result=$original.result index=1 kind=word start=3 end=6 gap=" " text="say"
@original.item.2 source.item query=$original turn=$turn result=$original.result index=2 kind=literal start=7 end=11 gap=" " region=$original.region.0
@original.item.3 source.item query=$original turn=$turn result=$original.result index=3 kind=punct start=11 end=12 gap="" text="‼"
@receipt.original exec.receipt scope=source_analysis operation=tool.scan_source activation=original writes=original.result writes=original.region.0 writes=original.item.0 writes=original.item.1 writes=original.item.2 writes=original.item.3
@fresh tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default
@fresh.result source.scan_result query=$fresh turn=$turn policy=$source.delimiters.default status=verified input_text="🫖 say “🦉”‼" region=$fresh.region.0 item=$fresh.item.0 item=$fresh.item.1 item=$fresh.item.2 item=$fresh.item.3 trailing_gap=""
@fresh.region.0 source.literal_region query=$fresh turn=$turn result=$fresh.result policy=$source.delimiters.default index=0 container_start=7 container_end=11 start=8 end=10 text="🦉"
@fresh.item.0 source.item query=$fresh turn=$turn result=$fresh.result index=0 kind=punct start=0 end=2 gap="" text="🫖"
@fresh.item.1 source.item query=$fresh turn=$turn result=$fresh.result index=1 kind=word start=3 end=6 gap=" " text="say"
@fresh.item.2 source.item query=$fresh turn=$turn result=$fresh.result index=2 kind=literal start=7 end=11 gap=" " region=$fresh.region.0
@fresh.item.3 source.item query=$fresh turn=$turn result=$fresh.result index=3 kind=punct start=11 end=12 gap="" text="‼"
@receipt.fresh exec.receipt scope=expression_analysis operation=tool.scan_source activation=fresh writes=fresh.result writes=fresh.region.0 writes=fresh.item.0 writes=fresh.item.1 writes=fresh.item.2 writes=fresh.item.3
```

## Request

```sop
@turn turn.input text="🫖 say “🦉”‼"
@application sem.source_application turn=$turn result=$original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$original.region.0
```

## Result

### Variant 1

```sop
@seal ground.source_tape_seal turn=$turn result=$original.result recheck=$fresh.result query=$original input=$turn input=$source.delimiters.default policy=$source.delimiters.default input_text="🫖 say “🦉”‼" trailing_gap="" item=$original.item.0 item=$original.item.1 item=$original.item.2 item=$original.item.3 region=$original.region.0
@seal.original.region.0 ground.source_region_seal query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=7 container_end=11 start=8 end=10 text="🦉" origin=$original.region.0
@seal.original.item.0 ground.source_item_seal query=$original turn=$turn result=$original.result index=0 kind=punct start=0 end=2 gap="" text="🫖" origin=$original.item.0
@seal.original.item.1 ground.source_item_seal query=$original turn=$turn result=$original.result index=1 kind=word start=3 end=6 gap=" " text="say" origin=$original.item.1
@seal.original.item.2 ground.source_item_seal query=$original turn=$turn result=$original.result index=2 kind=literal start=7 end=11 gap=" " region=$original.region.0 origin=$original.item.2
@seal.original.item.3 ground.source_item_seal query=$original turn=$turn result=$original.result index=3 kind=punct start=11 end=12 gap="" text="‼" origin=$original.item.3
```
