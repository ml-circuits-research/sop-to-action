---
id: "plan_refinement/duplicate-meaning-distinct-goals/greenhouse"
stage: "plan_refinement"
family: "duplicate-meaning-distinct-goals"
origin: "eval/stages/cases.mjs#plan_refinement/duplicate-meaning-distinct-goals/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@second.goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
