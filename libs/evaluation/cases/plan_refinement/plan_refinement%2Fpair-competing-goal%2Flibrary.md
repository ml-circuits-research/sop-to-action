---
id: "plan_refinement/pair-competing-goal/library"
stage: "plan_refinement"
family: "pair-competing-goal"
origin: "eval/stages/cases.mjs#plan_refinement/pair-competing-goal/library"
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
@other.goal plan.goal source=$clause label="Nora Vale" relation=founded
```

## Result

### Variant 1

```sop
# empty
```
