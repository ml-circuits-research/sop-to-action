---
id: "realization/exploration-batch/evidenced-realization/opening-hour"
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
@request turn.input text="State the opening time from the notice."
@evidence turn.input text="The reading room opens at 09:30 Monday."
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
