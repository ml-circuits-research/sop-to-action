---
id: "plan_to_tool/pair-lookups/library"
stage: "plan_to_tool"
family: "pair-lookups"
origin: "eval/stages/cases.mjs#plan_to_tool/pair-lookups/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded right_label="Nora Vale"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Nora Vale" relation=founded limit=8
@pair plan.pair goal=$goal left=$left right=$right
```

## Result

### Variant 1

```sop
@expected.left tool.lookup input=$left
@expected.right tool.lookup input=$right
```
