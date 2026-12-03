---
id: "plan_refinement/pair-same-label/station"
stage: "plan_refinement"
family: "pair-same-label"
origin: "eval/stages/cases.mjs#plan_refinement/pair-same-label/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates right_label="Alder Research Station"
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
```
