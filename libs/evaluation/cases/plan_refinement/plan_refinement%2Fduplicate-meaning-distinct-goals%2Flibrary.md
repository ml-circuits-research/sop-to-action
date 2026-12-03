---
id: "plan_refinement/duplicate-meaning-distinct-goals/library"
stage: "plan_refinement"
family: "duplicate-meaning-distinct-goals"
origin: "eval/stages/cases.mjs#plan_refinement/duplicate-meaning-distinct-goals/library"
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
@second.goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
```

## Result

### Variant 1

```sop
# empty
```
