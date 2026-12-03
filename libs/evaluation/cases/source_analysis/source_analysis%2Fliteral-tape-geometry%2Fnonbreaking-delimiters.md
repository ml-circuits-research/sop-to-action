---
id: "source_analysis/literal-tape-geometry/nonbreaking-delimiters"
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
@turn turn.input text=" Show “line” . "
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text=" Show “line” . " region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 trailing_gap=" "
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=6 container_end=12 start=7 end=11 text="line"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=1 end=5 gap=" " text="Show"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=6 end=12 gap=" " region=$scan.region.0
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=punct start=13 end=14 gap=" " text="."
```
