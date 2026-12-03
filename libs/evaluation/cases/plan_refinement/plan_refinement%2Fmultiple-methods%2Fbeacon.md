---
id: "plan_refinement/multiple-methods/beacon"
stage: "plan_refinement"
family: "multiple-methods"
origin: "eval/stages/cases.mjs#plan_refinement/multiple-methods/beacon"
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
@method.other plan.method operation=lookup limit=4
```

## Result

### Variant 1

```sop
# empty
```
