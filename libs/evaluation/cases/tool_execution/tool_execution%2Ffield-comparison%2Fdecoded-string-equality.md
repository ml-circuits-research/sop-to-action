---
id: "tool_execution/field-comparison/decoded-string-equality"
stage: "tool_execution"
family: "field-comparison"
origin: "eval/stages/field-compare-cases.mjs#tool_execution/field-comparison/decoded-string-equality"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@left turn.input text="Orchid"
@right turn.input text="\u004frchid"
@call tool.field_compare left=$left right=$right field=text input=$left input=$right
```

## Result

### Variant 1

```sop
@result tool.field_comparison activation=$call left=$left right=$right field=text status=equal
```
