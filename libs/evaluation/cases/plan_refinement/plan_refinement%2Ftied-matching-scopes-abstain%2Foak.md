---
id: "plan_refinement/tied-matching-scopes-abstain/oak"
stage: "plan_refinement"
family: "tied-matching-scopes-abstain"
origin: "eval/stages/cases.mjs#plan_refinement/tied-matching-scopes-abstain/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description
@method.first plan.method operation=lookup limit=2 relation=description
@method.second plan.method operation=lookup limit=4 relation=description
```

## Result

### Variant 1

```sop
# empty
```
