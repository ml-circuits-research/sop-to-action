---
id: "plan_refinement/matching-scope-overrides-default/beacon"
stage: "plan_refinement"
family: "matching-scope-overrides-default"
origin: "eval/stages/cases.mjs#plan_refinement/matching-scope-overrides-default/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@method.scoped plan.method operation=lookup limit=2 relation=coordinates
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.scoped operation=lookup label="Beacon No. 7" relation=coordinates limit=2
```
