---
id: "plan_refinement/tied-matching-scopes-abstain/museum"
stage: "plan_refinement"
family: "tied-matching-scopes-abstain"
origin: "eval/stages/cases.mjs#plan_refinement/tied-matching-scopes-abstain/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded
@method.first plan.method operation=lookup limit=2 relation=founded
@method.second plan.method operation=lookup limit=4 relation=founded
```

## Result

### Variant 1

```sop
# empty
```
