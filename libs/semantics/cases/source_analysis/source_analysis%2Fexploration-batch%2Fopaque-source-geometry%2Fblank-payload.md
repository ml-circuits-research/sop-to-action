---
id: "source_analysis/exploration-batch/opaque-source-geometry/blank-payload"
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
@turn turn.input text="Send “ ” without adding words."
```

## Checks

### Required

```sop
@region source.literal_region turn=$turn start=6 end=7 text=" "
```
