---
id: "tool_execution/exploration-batch/field-identity-custody/case-sensitive-identifier"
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
@written syntax.nominal head="Pump A"
@recorded syntax.nominal head="Pump a"
@compare tool.field_compare left=$written right=$recorded field=head input=$written input=$recorded
```

## Checks

### Required

```sop
@outcome tool.field_comparison activation=$compare left=$written right=$recorded field=head status=different
```

### Forbidden

```sop
@crossed tool.field_comparison activation=$compare left=$recorded right=$written
```
