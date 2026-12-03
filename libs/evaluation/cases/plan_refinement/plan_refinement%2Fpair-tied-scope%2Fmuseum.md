---
id: "plan_refinement/pair-tied-scope/museum"
stage: "plan_refinement"
family: "pair-tied-scope"
origin: "eval/stages/cases.mjs#plan_refinement/pair-tied-scope/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded right_label="Theo Price"
@method.first plan.method operation=lookup limit=2 relation=founded
@method.second plan.method operation=lookup limit=4 relation=founded
```

## Result

### Variant 1

```sop
# empty
```
