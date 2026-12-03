---
id: "source_analysis/exploration-batch/invalid-delimiter/wrong-close-quote"
stage: "source_analysis"
family: "invalid-delimiter"
origin: "Independently authored input and boundary constraint"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Copy “No riders after nine'"
```

## Checks

### Required

```sop
@scan source.scan_result turn=$turn status=invalid
```

### Forbidden

```sop
@claimed source.literal_region turn=$turn
```
