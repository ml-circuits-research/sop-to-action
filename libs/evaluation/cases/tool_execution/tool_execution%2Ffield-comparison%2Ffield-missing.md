---
id: "tool_execution/field-comparison/field-missing"
stage: "tool_execution"
family: "field-comparison"
origin: "eval/stages/field-compare-cases.mjs#tool_execution/field-comparison/field-missing"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@left syntax.nominal head="topic" dependent="blue"
@right syntax.nominal head="topic"
@call tool.field_compare left=$left right=$right field=dependent input=$left input=$right
```

## Result

### Variant 1

```sop
@result tool.field_comparison activation=$call left=$left right=$right field=dependent status=unavailable
```
