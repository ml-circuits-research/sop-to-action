---
id: "result_to_reply/unknown-status-suppresses-fallback/greenhouse"
stage: "result_to_reply"
family: "unknown-status-suppresses-fallback"
origin: "eval/stages/cases.mjs#result_to_reply/unknown-status-suppresses-fallback/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is East-Side Greenhouse?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@request tool.lookup input=$step
@result tool.result status=pending step=$step label="East-Side Greenhouse" relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
