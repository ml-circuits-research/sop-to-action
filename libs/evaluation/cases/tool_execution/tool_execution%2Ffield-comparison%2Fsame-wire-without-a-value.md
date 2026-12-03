---
id: "tool_execution/field-comparison/same-wire-without-a-value"
stage: "tool_execution"
family: "field-comparison"
origin: "eval/stages/field-compare-cases.mjs#tool_execution/field-comparison/same-wire-without-a-value"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@left syntax.nominal head="topic"
@call tool.field_compare left=$left right=$left field=dependent input=$left
```

## Result

### Variant 1

```sop
@result tool.field_comparison activation=$call left=$left right=$left field=dependent status=unavailable
```
