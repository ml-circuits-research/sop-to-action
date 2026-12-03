---
id: "source_analysis/literal-tape-geometry/adjacent-literals"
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
@turn turn.input text="“alpha”“beta”"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="“alpha”“beta”" region=$scan.region.0 region=$scan.region.1 item=$scan.item.0 item=$scan.item.1 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=0 container_end=7 start=1 end=6 text="alpha"
@scan.region.1 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=1 container_start=7 container_end=13 start=8 end=12 text="beta"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=literal start=0 end=7 gap="" region=$scan.region.0
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=7 end=13 gap="" region=$scan.region.1
```
