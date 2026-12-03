---
id: "plan_refinement/multiple-goals/library"
stage: "plan_refinement"
family: "multiple-goals"
origin: "eval/stages/cases.mjs#plan_refinement/multiple-goals/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@second.goal plan.goal source=$clause label="Nora Vale" relation=description
```

## Result

### Variant 1

```sop
# empty
```
