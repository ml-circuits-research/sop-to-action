---
id: "source_analysis/delimiters-by-policy/astral-pair-width"
stage: "source_analysis"
family: "delimiters-by-policy"
origin: "independent contract fixture: delimiters-by-policy"
withoutDefaults: ["source.delimiters.default"]
variants: [{"name":"Expected output","mode":"pattern","absent":{"scan.result":["reason"]}}]
---

## Context

```sop
@source.delimiters.default source.delimiter_policy whitespace=ecmascript max_depth=8 open="🔓" close="🔒"
```

## Request

```sop
@turn turn.input text="Hold 🔓x🔒"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Hold 🔓x🔒" region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=10 start=7 end=8 text="x"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="Hold"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=5 end=10 gap=" " region=$scan.region.0
```
