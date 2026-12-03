---
id: "source_analysis/exploration-batch/opaque-source-geometry/apostrophe-and-quote"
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
@turn turn.input text="Don’t alter “the gardener's note”."
```

## Checks

### Required

```sop
@region source.literal_region turn=$turn start=13 end=32 text="the gardener's note"
```
