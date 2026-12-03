---
id: "source_analysis/delimiters-by-policy/letters-are-not-delimiters"
stage: "source_analysis"
family: "delimiters-by-policy"
origin: "independent contract fixture: delimiters-by-policy"
withoutDefaults: ["source.delimiters.default"]
variants: [{"name":"Expected output","mode":"pattern","absent":{"scan.result":["region","item","occurrence","trailing_gap"]}}]
---

## Context

```sop
@source.delimiters.default source.delimiter_policy whitespace=ecmascript max_depth=8 open="a" close="b"
```

## Request

```sop
@turn turn.input text="Keep openxclose."
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=invalid reason=policy input_text="Keep openxclose."
```
