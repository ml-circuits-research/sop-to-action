---
id: "plan_refinement/multiple-goals/beacon"
stage: "plan_refinement"
family: "multiple-goals"
origin: "eval/stages/cases.mjs#plan_refinement/multiple-goals/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@second.goal plan.goal source=$clause label="Avery Chen" relation=description
```

## Result

### Variant 1

```sop
# empty
```
