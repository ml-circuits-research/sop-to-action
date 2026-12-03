---
id: "plan_refinement/method-preference-intervention/installed-preference"
stage: "plan_refinement"
family: "method-preference-intervention"
origin: "eval/stages/cases.mjs#plan_refinement/method-preference-intervention/installed-preference"
withoutDefaults: []
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Cedar marsh" relation=area
@method.area plan.method operation=lookup limit=2 relation=area
```

## Result

### Variant 1

```sop
@expected plan.step goal=$goal method=$method.area operation=lookup label="Cedar marsh" relation=area limit=2
```
