---
id: "plan_refinement/duplicate-meaning-distinct-goals/oak"
stage: "plan_refinement"
family: "duplicate-meaning-distinct-goals"
origin: "eval/stages/cases.mjs#plan_refinement/duplicate-meaning-distinct-goals/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description
@second.goal plan.goal source=$clause label="Oak" relation=description
```

## Result

### Variant 1

```sop
# empty
```
