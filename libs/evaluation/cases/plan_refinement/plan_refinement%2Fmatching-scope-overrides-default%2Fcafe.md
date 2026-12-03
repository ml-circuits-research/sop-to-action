---
id: "plan_refinement/matching-scope-overrides-default/cafe"
stage: "plan_refinement"
family: "matching-scope-overrides-default"
origin: "eval/stages/cases.mjs#plan_refinement/matching-scope-overrides-default/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description
@method.scoped plan.method operation=lookup limit=2 relation=description
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.scoped operation=lookup label="Café Meridian" relation=description limit=2
```
