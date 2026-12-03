---
id: "plan_refinement/tied-matching-scopes-abstain/greenhouse"
stage: "plan_refinement"
family: "tied-matching-scopes-abstain"
origin: "eval/stages/cases.mjs#plan_refinement/tied-matching-scopes-abstain/greenhouse"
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
@method.first plan.method operation=lookup limit=2 relation=coordinates
@method.second plan.method operation=lookup limit=4 relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
