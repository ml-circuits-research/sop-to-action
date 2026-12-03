---
id: "plan_refinement/multiple-methods/museum"
stage: "plan_refinement"
family: "multiple-methods"
origin: "eval/stages/cases.mjs#plan_refinement/multiple-methods/museum"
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
@method.other plan.method operation=lookup limit=4
```

## Result

### Variant 1

```sop
# empty
```
