---
id: "plan_refinement/tied-matching-scopes-abstain/beacon"
stage: "plan_refinement"
family: "tied-matching-scopes-abstain"
origin: "eval/stages/cases.mjs#plan_refinement/tied-matching-scopes-abstain/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@method.first plan.method operation=lookup limit=2 relation=coordinates
@method.second plan.method operation=lookup limit=4 relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
