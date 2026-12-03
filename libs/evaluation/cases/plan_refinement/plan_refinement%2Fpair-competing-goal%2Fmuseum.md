---
id: "plan_refinement/pair-competing-goal/museum"
stage: "plan_refinement"
family: "pair-competing-goal"
origin: "eval/stages/cases.mjs#plan_refinement/pair-competing-goal/museum"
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
@other.goal plan.goal source=$clause label="Theo Price" relation=founded
```

## Result

### Variant 1

```sop
# empty
```
