---
id: "source_analysis/exploration-batch/opaque-source-geometry/nested-quotation"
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
@turn turn.input text="Keep “She wrote ‘Do not archive’ yesterday.” verbatim."
```

## Checks

### Required

```sop
@region source.literal_region turn=$turn start=6 end=43 text="She wrote ‘Do not archive’ yesterday."
```
