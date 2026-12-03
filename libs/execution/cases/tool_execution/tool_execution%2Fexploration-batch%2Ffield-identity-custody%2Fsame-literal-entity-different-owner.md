---
id: "tool_execution/exploration-batch/field-identity-custody/same-literal-entity-different-owner"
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
@written syntax.nominal head="Amira's notebook"
@recorded syntax.nominal head="Amira's notebook"
@compare tool.field_compare left=$written right=$recorded field=head input=$written input=$recorded
```

## Checks

### Required

```sop
@outcome tool.field_comparison activation=$compare left=$written right=$recorded field=head status=equal
```

### Forbidden

```sop
@crossed tool.field_comparison activation=$compare left=$recorded right=$written
```
