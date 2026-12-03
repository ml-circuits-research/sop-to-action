---
id: "source_analysis/plain-source/ordinary-statement"
stage: "source_analysis"
family: "plain-source"
origin: "independent contract fixture: plain-source"
variants: [{"name":"Expected output","mode":"pattern","absent":{"scan.result":["region","item","occurrence","trailing_gap"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="The station is open."
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=plain input_text="The station is open."
```
