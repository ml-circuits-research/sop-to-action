---
id: "expression_analysis/exploration-batch/arithmetic-literal-authority/separated-final-operation"
stage: "expression_analysis"
family: "arithmetic-literal-authority"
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
@turn turn.input text="Compute 7 times 12, minus 4."
@act syntax.clause form=imperative verb="Compute"
```

## Checks

### Required

```sop
@parse expr.parse_result turn=$turn status=parsed
@token expr.token turn=$turn start=20 end=25 text="minus"
```
