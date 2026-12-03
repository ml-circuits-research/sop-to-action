---
id: "source_analysis/literal-tape-geometry/outside-request-visible"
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
@turn turn.input text="Echo “x”. Answer exactly!"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Echo “x”. Answer exactly!" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 item=$scan.item.3 item=$scan.item.4 item=$scan.item.5 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=8 start=6 end=7 text="x"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="Echo"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=5 end=8 gap=" " region=$scan.region.0
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=punct start=8 end=9 gap="" text="."
@scan.item.3 source.item turn=$turn result=$scan.result index=3 kind=word start=10 end=16 gap=" " text="Answer"
@scan.item.4 source.item turn=$turn result=$scan.result index=4 kind=word start=17 end=24 gap=" " text="exactly"
@scan.item.5 source.item turn=$turn result=$scan.result index=5 kind=punct start=24 end=25 gap="" text="!"
```
