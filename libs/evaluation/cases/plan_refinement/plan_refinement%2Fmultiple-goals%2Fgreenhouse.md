---
id: "plan_refinement/multiple-goals/greenhouse"
stage: "plan_refinement"
family: "multiple-goals"
origin: "eval/stages/cases.mjs#plan_refinement/multiple-goals/greenhouse"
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
@second.goal plan.goal source=$clause label="Samira Lloyd" relation=description
```

## Result

### Variant 1

```sop
# empty
```
