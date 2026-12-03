---
id: "source_analysis/literal-tape-geometry/only-ascii-quoted-empty"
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
@turn turn.input text="\"\""
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="\"\"" region=$scan.region.0 item=$scan.item.0 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=0 container_end=2 start=1 end=1 text=""
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=literal start=0 end=2 gap="" region=$scan.region.0
```
