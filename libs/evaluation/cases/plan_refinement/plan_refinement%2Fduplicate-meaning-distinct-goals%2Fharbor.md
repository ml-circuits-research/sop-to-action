---
id: "plan_refinement/duplicate-meaning-distinct-goals/harbor"
stage: "plan_refinement"
family: "duplicate-meaning-distinct-goals"
origin: "eval/stages/cases.mjs#plan_refinement/duplicate-meaning-distinct-goals/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description
@second.goal plan.goal source=$clause label="North Harbor" relation=description
```

## Result

### Variant 1

```sop
# empty
```
