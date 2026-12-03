---
id: "plan_refinement/tied-matching-scopes-abstain/station"
stage: "plan_refinement"
family: "tied-matching-scopes-abstain"
origin: "eval/stages/cases.mjs#plan_refinement/tied-matching-scopes-abstain/station"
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
@method.first plan.method operation=lookup limit=2 relation=coordinates
@method.second plan.method operation=lookup limit=4 relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
