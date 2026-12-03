---
id: "source_analysis/delimiters-by-policy/reject-inside-only-outside"
stage: "source_analysis"
family: "delimiters-by-policy"
origin: "independent contract fixture: delimiters-by-policy"
withoutDefaults: ["source.delimiters.default"]
variants: [{"name":"Expected output","mode":"pattern","absent":{"scan.result":["reason"]}}]
---

## Context

```sop
@source.delimiters.default source.delimiter_policy whitespace=ecmascript max_depth=8 open="“" close="”" reject="«"
```

## Request

```sop
@turn turn.input text="Keep “«a»”"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Keep “«a»”" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=10 start=6 end=9 text="«a»"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="Keep"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=5 end=10 gap=" " region=$scan.region.0
```
