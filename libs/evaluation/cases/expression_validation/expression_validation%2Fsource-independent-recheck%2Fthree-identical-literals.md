---
id: "expression_validation/source-independent-recheck/three-identical-literals"
stage: "expression_validation"
family: "source-independent-recheck"
origin: "independent contract fixture: source-independent-recheck"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@original tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default
@original.result source.scan_result query=$original turn=$turn policy=$source.delimiters.default status=verified input_text="Echo “same”, “same”, “same”" region=$original.region.0 region=$original.region.1 region=$original.region.2 item=$original.item.0 item=$original.item.1 item=$original.item.2 item=$original.item.3 item=$original.item.4 item=$original.item.5 trailing_gap=""
@original.region.0 source.literal_region query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=5 container_end=11 start=6 end=10 text="same"
@original.region.1 source.literal_region query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=1 container_start=13 container_end=19 start=14 end=18 text="same"
@original.region.2 source.literal_region query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=2 container_start=21 container_end=27 start=22 end=26 text="same"
@original.item.0 source.item query=$original turn=$turn result=$original.result index=0 kind=word start=0 end=4 gap="" text="Echo"
@original.item.1 source.item query=$original turn=$turn result=$original.result index=1 kind=literal start=5 end=11 gap=" " region=$original.region.0
@original.item.2 source.item query=$original turn=$turn result=$original.result index=2 kind=punct start=11 end=12 gap="" text=","
@original.item.3 source.item query=$original turn=$turn result=$original.result index=3 kind=literal start=13 end=19 gap=" " region=$original.region.1
@original.item.4 source.item query=$original turn=$turn result=$original.result index=4 kind=punct start=19 end=20 gap="" text=","
@original.item.5 source.item query=$original turn=$turn result=$original.result index=5 kind=literal start=21 end=27 gap=" " region=$original.region.2
@receipt.original exec.receipt scope=source_analysis operation=tool.scan_source activation=original writes=original.result writes=original.region.0 writes=original.region.1 writes=original.region.2 writes=original.item.0 writes=original.item.1 writes=original.item.2 writes=original.item.3 writes=original.item.4 writes=original.item.5
@fresh tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default
@fresh.result source.scan_result query=$fresh turn=$turn policy=$source.delimiters.default status=verified input_text="Echo “same”, “same”, “same”" region=$fresh.region.0 region=$fresh.region.1 region=$fresh.region.2 item=$fresh.item.0 item=$fresh.item.1 item=$fresh.item.2 item=$fresh.item.3 item=$fresh.item.4 item=$fresh.item.5 trailing_gap=""
@fresh.region.0 source.literal_region query=$fresh turn=$turn result=$fresh.result policy=$source.delimiters.default index=0 container_start=5 container_end=11 start=6 end=10 text="same"
@fresh.region.1 source.literal_region query=$fresh turn=$turn result=$fresh.result policy=$source.delimiters.default index=1 container_start=13 container_end=19 start=14 end=18 text="same"
@fresh.region.2 source.literal_region query=$fresh turn=$turn result=$fresh.result policy=$source.delimiters.default index=2 container_start=21 container_end=27 start=22 end=26 text="same"
@fresh.item.0 source.item query=$fresh turn=$turn result=$fresh.result index=0 kind=word start=0 end=4 gap="" text="Echo"
@fresh.item.1 source.item query=$fresh turn=$turn result=$fresh.result index=1 kind=literal start=5 end=11 gap=" " region=$fresh.region.0
@fresh.item.2 source.item query=$fresh turn=$turn result=$fresh.result index=2 kind=punct start=11 end=12 gap="" text=","
@fresh.item.3 source.item query=$fresh turn=$turn result=$fresh.result index=3 kind=literal start=13 end=19 gap=" " region=$fresh.region.1
@fresh.item.4 source.item query=$fresh turn=$turn result=$fresh.result index=4 kind=punct start=19 end=20 gap="" text=","
@fresh.item.5 source.item query=$fresh turn=$turn result=$fresh.result index=5 kind=literal start=21 end=27 gap=" " region=$fresh.region.2
@receipt.fresh exec.receipt scope=expression_analysis operation=tool.scan_source activation=fresh writes=fresh.result writes=fresh.region.0 writes=fresh.region.1 writes=fresh.region.2 writes=fresh.item.0 writes=fresh.item.1 writes=fresh.item.2 writes=fresh.item.3 writes=fresh.item.4 writes=fresh.item.5
```

## Request

```sop
@turn turn.input text="Echo “same”, “same”, “same”"
@application sem.source_application turn=$turn result=$original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$original.region.0
```

## Result

### Variant 1

```sop
@seal ground.source_tape_seal turn=$turn result=$original.result recheck=$fresh.result query=$original input=$turn input=$source.delimiters.default policy=$source.delimiters.default input_text="Echo “same”, “same”, “same”" trailing_gap="" item=$original.item.0 item=$original.item.1 item=$original.item.2 item=$original.item.3 item=$original.item.4 item=$original.item.5 region=$original.region.0 region=$original.region.1 region=$original.region.2
@seal.original.region.0 ground.source_region_seal query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=5 container_end=11 start=6 end=10 text="same" origin=$original.region.0
@seal.original.region.1 ground.source_region_seal query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=1 container_start=13 container_end=19 start=14 end=18 text="same" origin=$original.region.1
@seal.original.region.2 ground.source_region_seal query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=2 container_start=21 container_end=27 start=22 end=26 text="same" origin=$original.region.2
@seal.original.item.0 ground.source_item_seal query=$original turn=$turn result=$original.result index=0 kind=word start=0 end=4 gap="" text="Echo" origin=$original.item.0
@seal.original.item.1 ground.source_item_seal query=$original turn=$turn result=$original.result index=1 kind=literal start=5 end=11 gap=" " region=$original.region.0 origin=$original.item.1
@seal.original.item.2 ground.source_item_seal query=$original turn=$turn result=$original.result index=2 kind=punct start=11 end=12 gap="" text="," origin=$original.item.2
@seal.original.item.3 ground.source_item_seal query=$original turn=$turn result=$original.result index=3 kind=literal start=13 end=19 gap=" " region=$original.region.1 origin=$original.item.3
@seal.original.item.4 ground.source_item_seal query=$original turn=$turn result=$original.result index=4 kind=punct start=19 end=20 gap="" text="," origin=$original.item.4
@seal.original.item.5 ground.source_item_seal query=$original turn=$turn result=$original.result index=5 kind=literal start=21 end=27 gap=" " region=$original.region.2 origin=$original.item.5
```
