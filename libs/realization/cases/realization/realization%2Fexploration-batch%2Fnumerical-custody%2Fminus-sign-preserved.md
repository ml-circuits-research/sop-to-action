---
id: "realization/exploration-batch/numerical-custody/minus-sign-preserved"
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
@request turn.input text="What is 14 minus 28? Reply with only the number."
@answer tool.arithmetic_value root=true status=found value="-14"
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
