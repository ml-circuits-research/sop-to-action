---
id: "result_to_reply/unknown-status-suppresses-fallback/library"
stage: "result_to_reply"
family: "unknown-status-suppresses-fallback"
origin: "eval/stages/cases.mjs#result_to_reply/unknown-status-suppresses-fallback/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Maple Street Public Library?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@request tool.lookup input=$step
@result tool.result status=pending step=$step label="Maple Street Public Library" relation=founded
```

## Result

### Variant 1

```sop
# empty
```
