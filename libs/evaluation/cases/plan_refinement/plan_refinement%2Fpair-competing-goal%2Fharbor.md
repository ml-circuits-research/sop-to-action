---
id: "plan_refinement/pair-competing-goal/harbor"
stage: "plan_refinement"
family: "pair-competing-goal"
origin: "eval/stages/cases.mjs#plan_refinement/pair-competing-goal/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description right_label="Amelia Reed"
@other.goal plan.goal source=$clause label="Amelia Reed" relation=description
```

## Result

### Variant 1

```sop
# empty
```
