---
id: "result_to_reply/pair-unrelated-result-cannot-replace-right/oak"
stage: "result_to_reply"
family: "pair-unrelated-result-cannot-replace-right"
origin: "eval/stages/cases.mjs#result_to_reply/pair-unrelated-result-cannot-replace-right/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Oak?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Oak" relation=description right_label="Iris Okafor"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Oak" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Iris Okafor" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@other plan.step goal=$goal method=$method.lookup operation=lookup label="Iris Okafor" relation=description limit=8
@left.result tool.result status=missing step=$left label="Oak" relation=description
@other.result tool.result status=unavailable step=$other label="Iris Okafor" relation=description
```

## Result

### Variant 1

```sop
# empty
```
