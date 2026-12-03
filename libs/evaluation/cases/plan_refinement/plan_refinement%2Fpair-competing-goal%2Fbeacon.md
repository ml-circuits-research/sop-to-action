---
id: "plan_refinement/pair-competing-goal/beacon"
stage: "plan_refinement"
family: "pair-competing-goal"
origin: "eval/stages/cases.mjs#plan_refinement/pair-competing-goal/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates right_label="Avery Chen"
@other.goal plan.goal source=$clause label="Avery Chen" relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
