---
id: "source_analysis/exploration-batch/opaque-source-geometry/scheduled-message"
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
@turn turn.input text="Repeat “Please confirm Tuesday at 10:30.”"
```

## Checks

### Required

```sop
@region source.literal_region turn=$turn start=8 end=40 text="Please confirm Tuesday at 10:30."
```
