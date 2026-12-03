---
id: "plan_refinement/unmatched-scope-uses-default/station"
stage: "plan_refinement"
family: "unmatched-scope-uses-default"
origin: "eval/stages/cases.mjs#plan_refinement/unmatched-scope-uses-default/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates
@method.other plan.method operation=lookup limit=2 relation=population
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=8
```
