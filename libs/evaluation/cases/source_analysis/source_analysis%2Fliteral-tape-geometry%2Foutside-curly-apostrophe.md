---
id: "source_analysis/literal-tape-geometry/outside-curly-apostrophe"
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
@turn turn.input text="You’re holding “it”."
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="You’re holding “it”." region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 item=$scan.item.3 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=15 container_end=19 start=16 end=18 text="it"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=6 gap="" text="You’re"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=word start=7 end=14 gap=" " text="holding"
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=literal start=15 end=19 gap=" " region=$scan.region.0
@scan.item.3 source.item turn=$turn result=$scan.result index=3 kind=punct start=19 end=20 gap="" text="."
```
