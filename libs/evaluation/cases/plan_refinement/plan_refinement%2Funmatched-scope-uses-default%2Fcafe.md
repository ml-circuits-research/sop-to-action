---
id: "plan_refinement/unmatched-scope-uses-default/cafe"
stage: "plan_refinement"
family: "unmatched-scope-uses-default"
origin: "eval/stages/cases.mjs#plan_refinement/unmatched-scope-uses-default/cafe"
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
@method.other plan.method operation=lookup limit=2 relation=population
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
```
