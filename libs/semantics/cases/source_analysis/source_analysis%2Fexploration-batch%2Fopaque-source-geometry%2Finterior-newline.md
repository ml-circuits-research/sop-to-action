---
id: "source_analysis/exploration-batch/opaque-source-geometry/interior-newline"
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
@turn turn.input text="Keep “Door opens at noon.\nUse the ramp.” exactly."
```

## Checks

### Required

```sop
@region source.literal_region turn=$turn start=6 end=39 text="Door opens at noon.\nUse the ramp."
```
