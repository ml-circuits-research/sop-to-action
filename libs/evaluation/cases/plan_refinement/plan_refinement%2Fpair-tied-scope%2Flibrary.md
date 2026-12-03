---
id: "plan_refinement/pair-tied-scope/library"
stage: "plan_refinement"
family: "pair-tied-scope"
origin: "eval/stages/cases.mjs#plan_refinement/pair-tied-scope/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded right_label="Nora Vale"
@method.first plan.method operation=lookup limit=2 relation=founded
@method.second plan.method operation=lookup limit=4 relation=founded
```

## Result

### Variant 1

```sop
# empty
```
