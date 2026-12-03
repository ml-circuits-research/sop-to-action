---
id: "plan_refinement/pair-competing-goal/oak"
stage: "plan_refinement"
family: "pair-competing-goal"
origin: "eval/stages/cases.mjs#plan_refinement/pair-competing-goal/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description right_label="Iris Okafor"
@other.goal plan.goal source=$clause label="Iris Okafor" relation=description
```

## Result

### Variant 1

```sop
# empty
```
