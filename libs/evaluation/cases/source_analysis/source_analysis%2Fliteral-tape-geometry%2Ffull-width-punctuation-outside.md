---
id: "source_analysis/literal-tape-geometry/full-width-punctuation-outside"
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
@turn turn.input text="原文：“こんにちは”。"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="原文：“こんにちは”。" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 item=$scan.item.3 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=3 container_end=10 start=4 end=9 text="こんにちは"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=2 gap="" text="原文"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=punct start=2 end=3 gap="" text="："
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=literal start=3 end=10 gap="" region=$scan.region.0
@scan.item.3 source.item turn=$turn result=$scan.result index=3 kind=punct start=10 end=11 gap="" text="。"
```
