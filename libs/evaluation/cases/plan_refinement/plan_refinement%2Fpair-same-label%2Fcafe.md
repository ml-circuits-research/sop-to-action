---
id: "plan_refinement/pair-same-label/cafe"
stage: "plan_refinement"
family: "pair-same-label"
origin: "eval/stages/cases.mjs#plan_refinement/pair-same-label/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description right_label="Café Meridian"
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
```
