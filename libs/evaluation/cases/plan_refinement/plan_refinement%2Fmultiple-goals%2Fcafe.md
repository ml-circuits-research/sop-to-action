---
id: "plan_refinement/multiple-goals/cafe"
stage: "plan_refinement"
family: "multiple-goals"
origin: "eval/stages/cases.mjs#plan_refinement/multiple-goals/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description
@second.goal plan.goal source=$clause label="Ada Rivera" relation=description
```

## Result

### Variant 1

```sop
# empty
```
