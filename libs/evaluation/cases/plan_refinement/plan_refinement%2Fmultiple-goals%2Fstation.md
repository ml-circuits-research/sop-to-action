---
id: "plan_refinement/multiple-goals/station"
stage: "plan_refinement"
family: "multiple-goals"
origin: "eval/stages/cases.mjs#plan_refinement/multiple-goals/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates
@second.goal plan.goal source=$clause label="Jonah Finch" relation=description
```

## Result

### Variant 1

```sop
# empty
```
