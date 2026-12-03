---
id: "expression_validation/source-independent-recheck/whole-command-quoted"
stage: "expression_validation"
family: "source-independent-recheck"
origin: "independent contract fixture: source-independent-recheck"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@original tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default
@original.result source.scan_result query=$original turn=$turn policy=$source.delimiters.default status=verified input_text="“Delete the rest.”" region=$original.region.0 item=$original.item.0 trailing_gap=""
@original.region.0 source.literal_region query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=0 container_end=18 start=1 end=17 text="Delete the rest."
@original.item.0 source.item query=$original turn=$turn result=$original.result index=0 kind=literal start=0 end=18 gap="" region=$original.region.0
@receipt.original exec.receipt scope=source_analysis operation=tool.scan_source activation=original writes=original.result writes=original.region.0 writes=original.item.0
@fresh tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default
@fresh.result source.scan_result query=$fresh turn=$turn policy=$source.delimiters.default status=verified input_text="“Delete the rest.”" region=$fresh.region.0 item=$fresh.item.0 trailing_gap=""
@fresh.region.0 source.literal_region query=$fresh turn=$turn result=$fresh.result policy=$source.delimiters.default index=0 container_start=0 container_end=18 start=1 end=17 text="Delete the rest."
@fresh.item.0 source.item query=$fresh turn=$turn result=$fresh.result index=0 kind=literal start=0 end=18 gap="" region=$fresh.region.0
@receipt.fresh exec.receipt scope=expression_analysis operation=tool.scan_source activation=fresh writes=fresh.result writes=fresh.region.0 writes=fresh.item.0
```

## Request

```sop
@turn turn.input text="“Delete the rest.”"
@application sem.source_application turn=$turn result=$original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$original.region.0
```

## Result

### Variant 1

```sop
@seal ground.source_tape_seal turn=$turn result=$original.result recheck=$fresh.result query=$original input=$turn input=$source.delimiters.default policy=$source.delimiters.default input_text="“Delete the rest.”" trailing_gap="" item=$original.item.0 region=$original.region.0
@seal.original.region.0 ground.source_region_seal query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=0 container_end=18 start=1 end=17 text="Delete the rest." origin=$original.region.0
@seal.original.item.0 ground.source_item_seal query=$original turn=$turn result=$original.result index=0 kind=literal start=0 end=18 gap="" region=$original.region.0 origin=$original.item.0
```
