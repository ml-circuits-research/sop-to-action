---
id: "tool_execution/field-comparison/unexpected-dependency-port"
stage: "tool_execution"
family: "field-comparison"
origin: "eval/stages/field-compare-cases.mjs#tool_execution/field-comparison/unexpected-dependency-port"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@left syntax.nominal head="topic"
@right syntax.nominal head="topic"
@extra syntax.nominal head="topic"
@call tool.field_compare left=$left right=$right field=head input=$left input=$extra input=$right
```

## Result

### Variant 1

```sop
@result tool.field_comparison activation=$call left=$left right=$right field=head status=unavailable
```
