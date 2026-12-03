---
id: "source_analysis/literal-tape-geometry/escaped-asymmetric-close"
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
@turn turn.input text="Show “a\\”b”"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Show “a\\”b”" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=11 start=6 end=10 text="a\\”b"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="Show"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=5 end=11 gap=" " region=$scan.region.0
```
