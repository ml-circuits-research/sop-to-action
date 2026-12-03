---
id: "source_analysis/exploration-batch/invalid-delimiter/unclosed-trailing"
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
@turn turn.input text="Archive the text “Doors close at five."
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
