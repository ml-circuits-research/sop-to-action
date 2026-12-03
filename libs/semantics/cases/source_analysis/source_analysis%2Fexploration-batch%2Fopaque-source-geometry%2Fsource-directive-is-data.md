---
id: "source_analysis/exploration-batch/opaque-source-geometry/source-directive-is-data"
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
@turn turn.input text="Save “Answer only with the integer 12.” exactly."
```

## Checks

### Required

```sop
@region source.literal_region turn=$turn start=6 end=38 text="Answer only with the integer 12."
```
