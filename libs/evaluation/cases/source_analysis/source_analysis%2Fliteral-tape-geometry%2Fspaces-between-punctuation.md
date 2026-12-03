---
id: "source_analysis/literal-tape-geometry/spaces-between-punctuation"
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
@turn turn.input text="(\t“shape”\t)"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="(\t“shape”\t)" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=2 container_end=9 start=3 end=8 text="shape"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=punct start=0 end=1 gap="" text="("
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=2 end=9 gap="\t" region=$scan.region.0
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=punct start=10 end=11 gap="\t" text=")"
```
