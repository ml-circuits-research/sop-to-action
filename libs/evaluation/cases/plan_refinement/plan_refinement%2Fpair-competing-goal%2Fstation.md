---
id: "plan_refinement/pair-competing-goal/station"
stage: "plan_refinement"
family: "pair-competing-goal"
origin: "eval/stages/cases.mjs#plan_refinement/pair-competing-goal/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates right_label="Jonah Finch"
@other.goal plan.goal source=$clause label="Jonah Finch" relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
