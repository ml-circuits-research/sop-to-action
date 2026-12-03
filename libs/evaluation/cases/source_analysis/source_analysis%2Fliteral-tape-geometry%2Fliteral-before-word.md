---
id: "source_analysis/literal-tape-geometry/literal-before-word"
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
@turn turn.input text="“one”echo."
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="“one”echo." region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=0 container_end=5 start=1 end=4 text="one"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=literal start=0 end=5 gap="" region=$scan.region.0
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=word start=5 end=9 gap="" text="echo"
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=punct start=9 end=10 gap="" text="."
```
