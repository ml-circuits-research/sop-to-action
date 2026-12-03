---
id: "source_analysis/admitted-passage/reshape"
stage: "source_analysis"
family: "admitted-passage"
origin: "independent contract fixture: admitted-passage"
variants: [{"name":"Expected output","mode":"pattern","absent":{"scan.result":["region","item","occurrence","trailing_gap"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Admitted directive: 1) “One.”\n2) “Two.”"
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=18 start=20 end=39 text="1) “One.”\n2) “Two.”"
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=excluded reason=supplied_passage input_text="Admitted directive: 1) “One.”\n2) “Two.”"
```
