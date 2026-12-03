---
id: "source_analysis/literal-tape-geometry/outside-apostrophe"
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
@turn turn.input text="Don't change “it”!"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Don't change “it”!" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 item=$scan.item.3 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=13 container_end=17 start=14 end=16 text="it"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=5 gap="" text="Don't"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=word start=6 end=12 gap=" " text="change"
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=literal start=13 end=17 gap=" " region=$scan.region.0
@scan.item.3 source.item turn=$turn result=$scan.result index=3 kind=punct start=17 end=18 gap="" text="!"
```
