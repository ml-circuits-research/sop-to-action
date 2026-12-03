---
id: "plan_refinement/multiple-goals/museum"
stage: "plan_refinement"
family: "multiple-goals"
origin: "eval/stages/cases.mjs#plan_refinement/multiple-goals/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="River History Museum" relation=founded
@second.goal plan.goal source=$clause label="Theo Price" relation=description
```

## Result

### Variant 1

```sop
# empty
```
