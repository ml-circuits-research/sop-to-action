---
id: "realization/exploration-batch/evidenced-realization/apostrophes"
stage: "realization"
family: "evidenced-realization"
origin: "Independently authored input and boundary constraint"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
@format cnl.template status=found pattern="{text}"
```

## Request

```sop
@request turn.input text="Give the exact recorded location."
@evidence turn.input text="Amira's notebook is on the east shelf."
@render cnl.render input=$evidence input=$format
```

## Checks

### Required

```sop
@output chat.reply source=$evidence template=$format result=found
```

### Forbidden

```sop
@wrong chat.reply source=$request
```
