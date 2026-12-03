---
id: "source_analysis/delimiters-fail-closed/quote-as-prime"
stage: "source_analysis"
family: "delimiters-fail-closed"
origin: "independent contract fixture: delimiters-fail-closed"
variants: [{"name":"Expected output","mode":"pattern","absent":{"scan.result":["region","item","occurrence","trailing_gap"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Measure 8' exactly"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=invalid reason=unsupported_delimiter input_text="Measure 8' exactly"
```
