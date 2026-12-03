---
id: "plan_refinement/pair-tied-scope/greenhouse"
stage: "plan_refinement"
family: "pair-tied-scope"
origin: "eval/stages/cases.mjs#plan_refinement/pair-tied-scope/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates right_label="Samira Lloyd"
@method.first plan.method operation=lookup limit=2 relation=coordinates
@method.second plan.method operation=lookup limit=4 relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
