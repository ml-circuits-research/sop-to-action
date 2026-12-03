---
id: "result_to_reply/pair-unrelated-result-cannot-replace-right/library"
stage: "result_to_reply"
family: "pair-unrelated-result-cannot-replace-right"
origin: "eval/stages/cases.mjs#result_to_reply/pair-unrelated-result-cannot-replace-right/library"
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
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded right_label="Nora Vale"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Nora Vale" relation=founded limit=8
@pair plan.pair goal=$goal left=$left right=$right
@other plan.step goal=$goal method=$method.lookup operation=lookup label="Nora Vale" relation=founded limit=8
@left.result tool.result status=missing step=$left label="Maple Street Public Library" relation=founded
@other.result tool.result status=unavailable step=$other label="Nora Vale" relation=founded
```

## Result

### Variant 1

```sop
# empty
```
