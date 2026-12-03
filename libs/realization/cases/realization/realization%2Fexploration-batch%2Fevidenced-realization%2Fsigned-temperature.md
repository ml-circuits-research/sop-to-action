---
id: "realization/exploration-batch/evidenced-realization/signed-temperature"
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
@request turn.input text="Report the measured temperature."
@evidence turn.input text="The starting temperature was −3.25 °C."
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
