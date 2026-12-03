---
id: "tool_execution/field-comparison/typed-empty-string"
stage: "tool_execution"
family: "field-comparison"
origin: "eval/stages/field-compare-cases.mjs#tool_execution/field-comparison/typed-empty-string"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@left turn.input text=""
@right turn.input text=""
@call tool.field_compare left=$left right=$right field=text input=$left input=$right
```

## Result

### Variant 1

```sop
@result tool.field_comparison activation=$call left=$left right=$right field=text status=equal
```
