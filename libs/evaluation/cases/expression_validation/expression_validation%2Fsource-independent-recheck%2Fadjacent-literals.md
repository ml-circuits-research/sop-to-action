---
id: "expression_validation/source-independent-recheck/adjacent-literals"
stage: "expression_validation"
family: "source-independent-recheck"
origin: "independent contract fixture: source-independent-recheck"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@original tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default
@original.result source.scan_result query=$original turn=$turn policy=$source.delimiters.default status=verified input_text="“alpha”“beta”" region=$original.region.0 region=$original.region.1 item=$original.item.0 item=$original.item.1 trailing_gap=""
@original.region.0 source.literal_region query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=0 container_end=7 start=1 end=6 text="alpha"
@original.region.1 source.literal_region query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=1 container_start=7 container_end=13 start=8 end=12 text="beta"
@original.item.0 source.item query=$original turn=$turn result=$original.result index=0 kind=literal start=0 end=7 gap="" region=$original.region.0
@original.item.1 source.item query=$original turn=$turn result=$original.result index=1 kind=literal start=7 end=13 gap="" region=$original.region.1
@receipt.original exec.receipt scope=source_analysis operation=tool.scan_source activation=original writes=original.result writes=original.region.0 writes=original.region.1 writes=original.item.0 writes=original.item.1
@fresh tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default
@fresh.result source.scan_result query=$fresh turn=$turn policy=$source.delimiters.default status=verified input_text="“alpha”“beta”" region=$fresh.region.0 region=$fresh.region.1 item=$fresh.item.0 item=$fresh.item.1 trailing_gap=""
@fresh.region.0 source.literal_region query=$fresh turn=$turn result=$fresh.result policy=$source.delimiters.default index=0 container_start=0 container_end=7 start=1 end=6 text="alpha"
@fresh.region.1 source.literal_region query=$fresh turn=$turn result=$fresh.result policy=$source.delimiters.default index=1 container_start=7 container_end=13 start=8 end=12 text="beta"
@fresh.item.0 source.item query=$fresh turn=$turn result=$fresh.result index=0 kind=literal start=0 end=7 gap="" region=$fresh.region.0
@fresh.item.1 source.item query=$fresh turn=$turn result=$fresh.result index=1 kind=literal start=7 end=13 gap="" region=$fresh.region.1
@receipt.fresh exec.receipt scope=expression_analysis operation=tool.scan_source activation=fresh writes=fresh.result writes=fresh.region.0 writes=fresh.region.1 writes=fresh.item.0 writes=fresh.item.1
```

## Request

```sop
@turn turn.input text="“alpha”“beta”"
@application sem.source_application turn=$turn result=$original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$original.region.0
```

## Result

### Variant 1

```sop
@seal ground.source_tape_seal turn=$turn result=$original.result recheck=$fresh.result query=$original input=$turn input=$source.delimiters.default policy=$source.delimiters.default input_text="“alpha”“beta”" trailing_gap="" item=$original.item.0 item=$original.item.1 region=$original.region.0 region=$original.region.1
@seal.original.region.0 ground.source_region_seal query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=0 container_end=7 start=1 end=6 text="alpha" origin=$original.region.0
@seal.original.region.1 ground.source_region_seal query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=1 container_start=7 container_end=13 start=8 end=12 text="beta" origin=$original.region.1
@seal.original.item.0 ground.source_item_seal query=$original turn=$turn result=$original.result index=0 kind=literal start=0 end=7 gap="" region=$original.region.0 origin=$original.item.0
@seal.original.item.1 ground.source_item_seal query=$original turn=$turn result=$original.result index=1 kind=literal start=7 end=13 gap="" region=$original.region.1 origin=$original.item.1
```
