---
id: "source_analysis/exploration-batch/opaque-source-geometry/signed-value-data"
stage: "source_analysis"
family: "opaque-source-geometry"
origin: "Independently authored input and boundary constraint"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Copy “−3.25 °C”, then stop."
```

## Checks

### Required

```sop
@region source.literal_region turn=$turn start=6 end=14 text="−3.25 °C"
```
