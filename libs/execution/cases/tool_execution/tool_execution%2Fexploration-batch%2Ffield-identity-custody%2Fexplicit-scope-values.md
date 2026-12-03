---
id: "tool_execution/exploration-batch/field-identity-custody/explicit-scope-values"
stage: "tool_execution"
family: "field-identity-custody"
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
@written syntax.nominal head="meeting" dependent="Tuesday"
@recorded syntax.nominal head="meeting" dependent="Thursday"
@compare tool.field_compare left=$written right=$recorded field=dependent input=$written input=$recorded
```

## Checks

### Required

```sop
@outcome tool.field_comparison activation=$compare left=$written right=$recorded field=dependent status=different
```

### Forbidden

```sop
@crossed tool.field_comparison activation=$compare left=$recorded right=$written
```
