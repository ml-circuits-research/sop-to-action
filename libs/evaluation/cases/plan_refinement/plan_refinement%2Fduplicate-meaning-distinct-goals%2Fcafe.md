---
id: "plan_refinement/duplicate-meaning-distinct-goals/cafe"
stage: "plan_refinement"
family: "duplicate-meaning-distinct-goals"
origin: "eval/stages/cases.mjs#plan_refinement/duplicate-meaning-distinct-goals/cafe"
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
@second.goal plan.goal source=$clause label="Café Meridian" relation=description
```

## Result

### Variant 1

```sop
# empty
```
