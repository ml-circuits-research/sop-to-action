---
id: "source_analysis/literal-tape-geometry/combining-outside-word"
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
@turn turn.input text="Café: “é”"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Café: “é”" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=7 container_end=10 start=8 end=9 text="é"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=5 gap="" text="Café"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=punct start=5 end=6 gap="" text=":"
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=literal start=7 end=10 gap=" " region=$scan.region.0
```
