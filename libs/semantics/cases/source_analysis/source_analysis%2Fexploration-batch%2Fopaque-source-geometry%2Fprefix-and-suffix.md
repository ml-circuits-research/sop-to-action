---
id: "source_analysis/exploration-batch/opaque-source-geometry/prefix-and-suffix"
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
@turn turn.input text="Please file “Pump B is offline” today."
```

## Checks

### Required

```sop
@region source.literal_region turn=$turn start=13 end=30 text="Pump B is offline"
```
