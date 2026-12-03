---
id: "source_analysis/literal-tape-geometry/outside-number-and-underscore"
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
@turn turn.input text="a_09=“2.5”"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="a_09=“2.5”" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=10 start=6 end=9 text="2.5"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="a_09"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=punct start=4 end=5 gap="" text="="
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=literal start=5 end=10 gap="" region=$scan.region.0
```
