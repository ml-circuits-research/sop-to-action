---
id: "source_analysis/delimiters-by-policy/depth-one-limits-nested-pair"
stage: "source_analysis"
family: "delimiters-by-policy"
origin: "independent contract fixture: delimiters-by-policy"
withoutDefaults: ["source.delimiters.default"]
variants: [{"name":"Expected output","mode":"pattern","absent":{"scan.result":["region","item","occurrence","trailing_gap"]}}]
---

## Context

```sop
@source.delimiters.default source.delimiter_policy whitespace=ecmascript max_depth=1 open="“" open="\"" close="”" close="\""
```

## Request

```sop
@turn turn.input text="Keep “one \"two\"”."
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=limit reason=nesting input_text="Keep “one \"two\"”."
```
