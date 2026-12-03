---
id: "source_analysis/literal-tape-geometry/both-curly-and-ascii"
stage: "source_analysis"
family: "literal-tape-geometry"
origin: "independent contract fixture: literal-tape-geometry"
variants: [{"name":"Expected output","mode":"pattern","absent":{"scan.result":["reason"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="“north” → \"south\""
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="“north” → \"south\"" region=$scan.region.0 region=$scan.region.1 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=0 container_end=7 start=1 end=6 text="north"
@scan.region.1 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=1 container_start=10 container_end=17 start=11 end=16 text="south"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=literal start=0 end=7 gap="" region=$scan.region.0
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=punct start=8 end=9 gap=" " text="→"
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=literal start=10 end=17 gap=" " region=$scan.region.1
```
