---
id: "plan_refinement/duplicate-meaning-distinct-goals/station"
stage: "plan_refinement"
family: "duplicate-meaning-distinct-goals"
origin: "eval/stages/cases.mjs#plan_refinement/duplicate-meaning-distinct-goals/station"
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
@second.goal plan.goal source=$clause label="Alder Research Station" relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
