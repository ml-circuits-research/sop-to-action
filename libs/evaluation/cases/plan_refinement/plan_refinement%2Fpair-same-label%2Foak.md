---
id: "plan_refinement/pair-same-label/oak"
stage: "plan_refinement"
family: "pair-same-label"
origin: "eval/stages/cases.mjs#plan_refinement/pair-same-label/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description right_label="Oak"
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
```
