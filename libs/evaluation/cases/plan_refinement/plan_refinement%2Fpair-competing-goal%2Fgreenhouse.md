---
id: "plan_refinement/pair-competing-goal/greenhouse"
stage: "plan_refinement"
family: "pair-competing-goal"
origin: "eval/stages/cases.mjs#plan_refinement/pair-competing-goal/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates right_label="Samira Lloyd"
@other.goal plan.goal source=$clause label="Samira Lloyd" relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
