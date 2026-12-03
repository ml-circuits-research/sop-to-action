---
id: "source_analysis/literal-tape-geometry/two-line-tail"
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
@turn turn.input text="Show “first line\nsecond line”\n\tthen wait"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Show “first line\nsecond line”\n\tthen wait" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 item=$scan.item.3 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=29 start=6 end=28 text="first line\nsecond line"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="Show"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=5 end=29 gap=" " region=$scan.region.0
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=word start=31 end=35 gap="\n\t" text="then"
@scan.item.3 source.item turn=$turn result=$scan.result index=3 kind=word start=36 end=40 gap=" " text="wait"
```
