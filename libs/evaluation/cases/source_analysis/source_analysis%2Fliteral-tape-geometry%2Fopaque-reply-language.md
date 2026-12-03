---
id: "source_analysis/literal-tape-geometry/opaque-reply-language"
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
@turn turn.input text="Echo “x. Answer in one word.”?"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Echo “x. Answer in one word.”?" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=29 start=6 end=28 text="x. Answer in one word."
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="Echo"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=5 end=29 gap=" " region=$scan.region.0
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=punct start=29 end=30 gap="" text="?"
```
