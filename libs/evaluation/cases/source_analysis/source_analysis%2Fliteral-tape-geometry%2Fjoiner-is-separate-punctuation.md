---
id: "source_analysis/literal-tape-geometry/joiner-is-separate-punctuation"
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
@turn turn.input text="a‍b “c”"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="a‍b “c”" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 item=$scan.item.3 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=4 container_end=7 start=5 end=6 text="c"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=1 gap="" text="a"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=punct start=1 end=2 gap="" text="‍"
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=word start=2 end=3 gap="" text="b"
@scan.item.3 source.item turn=$turn result=$scan.result index=3 kind=literal start=4 end=7 gap=" " region=$scan.region.0
```
