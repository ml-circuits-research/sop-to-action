---
id: "realization/exploration-batch/numerical-custody/three-digit-total"
stage: "realization"
family: "numerical-custody"
origin: "Independently authored input and boundary constraint"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
@format cnl.template status=found pattern="{value}"
```

## Request

```sop
@request turn.input text="What is 6 times 118? Reply with only the number."
@answer tool.arithmetic_value root=true status=found value="708"
@render cnl.render input=$answer input=$format
```

## Checks

### Required

```sop
@output chat.reply source=$answer template=$format result=found
```

### Forbidden

```sop
@wrong chat.reply source=$request
```
