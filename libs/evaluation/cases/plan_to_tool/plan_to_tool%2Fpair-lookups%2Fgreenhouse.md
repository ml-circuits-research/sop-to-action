---
id: "plan_to_tool/pair-lookups/greenhouse"
stage: "plan_to_tool"
family: "pair-lookups"
origin: "eval/stages/cases.mjs#plan_to_tool/pair-lookups/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates right_label="Samira Lloyd"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Samira Lloyd" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
```

## Result

### Variant 1

```sop
@expected.left tool.lookup input=$left
@expected.right tool.lookup input=$right
```
