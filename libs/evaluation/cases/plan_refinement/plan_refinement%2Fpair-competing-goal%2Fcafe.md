---
id: "plan_refinement/pair-competing-goal/cafe"
stage: "plan_refinement"
family: "pair-competing-goal"
origin: "eval/stages/cases.mjs#plan_refinement/pair-competing-goal/cafe"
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
@other.goal plan.goal source=$clause label="Ada Rivera" relation=description
```

## Result

### Variant 1

```sop
# empty
```
