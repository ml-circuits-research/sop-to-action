---
id: "source_analysis/exploration-batch/opaque-source-geometry/punctuation-only-source"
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
@turn turn.input text="Print “#42 / ?” on the label."
```

## Checks

### Required

```sop
@region source.literal_region turn=$turn start=7 end=14 text="#42 / ?"
```
