---
id: "source_analysis/admitted-passage/extract"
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
@turn turn.input text="Admitted directive: The placard reads “Closed”."
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=18 start=20 end=47 text="The placard reads “Closed”."
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=excluded reason=supplied_passage input_text="Admitted directive: The placard reads “Closed”."
```
