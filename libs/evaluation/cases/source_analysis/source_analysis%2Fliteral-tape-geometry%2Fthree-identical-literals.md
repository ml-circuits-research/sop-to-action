---
id: "source_analysis/literal-tape-geometry/three-identical-literals"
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
@turn turn.input text="Echo “same”, “same”, “same”"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Echo “same”, “same”, “same”" region=$scan.region.0 region=$scan.region.1 region=$scan.region.2 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 item=$scan.item.3 item=$scan.item.4 item=$scan.item.5 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=11 start=6 end=10 text="same"
@scan.region.1 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=1 container_start=13 container_end=19 start=14 end=18 text="same"
@scan.region.2 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=2 container_start=21 container_end=27 start=22 end=26 text="same"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="Echo"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=5 end=11 gap=" " region=$scan.region.0
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=punct start=11 end=12 gap="" text=","
@scan.item.3 source.item turn=$turn result=$scan.result index=3 kind=literal start=13 end=19 gap=" " region=$scan.region.1
@scan.item.4 source.item turn=$turn result=$scan.result index=4 kind=punct start=19 end=20 gap="" text=","
@scan.item.5 source.item turn=$turn result=$scan.result index=5 kind=literal start=21 end=27 gap=" " region=$scan.region.2
```
