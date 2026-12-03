---
id: "expression_analysis/exploration-batch/arithmetic-literal-authority/nested-groups"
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
@turn turn.input text="Compute (7+(2*13))/3."
@act syntax.clause form=imperative verb="Compute"
```

## Checks

### Required

```sop
@parse expr.parse_result turn=$turn status=parsed
@token expr.token turn=$turn start=13 end=14 text="*"
```
