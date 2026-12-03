---
id: "expression_analysis/exploration-batch/arithmetic-literal-authority/spelled-divisor"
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
@turn turn.input text="Compute 140 divided by seven."
@act syntax.clause form=imperative verb="Compute"
```

## Checks

### Required

```sop
@parse expr.parse_result turn=$turn status=parsed
@token expr.token turn=$turn start=12 end=22 text="divided by"
```
