---
id: "source_analysis/literal-tape-geometry/raw-carriage-return"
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
@turn turn.input text="Keep “a\r\nb”.\r\n"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Keep “a\r\nb”.\r\n" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 trailing_gap="\r\n"
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=11 start=6 end=10 text="a\r\nb"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="Keep"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=5 end=11 gap=" " region=$scan.region.0
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=punct start=11 end=12 gap="" text="."
```
