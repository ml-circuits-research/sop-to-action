---
id: "plan_refinement/pair-tied-scope/cafe"
stage: "plan_refinement"
family: "pair-tied-scope"
origin: "eval/stages/cases.mjs#plan_refinement/pair-tied-scope/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description right_label="Ada Rivera"
@method.first plan.method operation=lookup limit=2 relation=description
@method.second plan.method operation=lookup limit=4 relation=description
```

## Result

### Variant 1

```sop
# empty
```
