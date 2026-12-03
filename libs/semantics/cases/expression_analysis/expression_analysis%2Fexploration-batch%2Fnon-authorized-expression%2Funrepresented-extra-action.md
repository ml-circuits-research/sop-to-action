---
id: "expression_analysis/exploration-batch/non-authorized-expression/unrepresented-extra-action"
stage: "expression_analysis"
family: "non-authorized-expression"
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
@turn turn.input text="Compute 9/3; send the result to Lena."
@act syntax.clause form=imperative verb="Compute"
```

## Checks

### Forbidden

```sop
@parse expr.parse_result turn=$turn status=parsed
```
