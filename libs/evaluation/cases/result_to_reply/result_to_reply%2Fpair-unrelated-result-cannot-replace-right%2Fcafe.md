---
id: "result_to_reply/pair-unrelated-result-cannot-replace-right/cafe"
stage: "result_to_reply"
family: "pair-unrelated-result-cannot-replace-right"
origin: "eval/stages/cases.mjs#result_to_reply/pair-unrelated-result-cannot-replace-right/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Café Meridian?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Café Meridian" relation=description right_label="Ada Rivera"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Ada Rivera" relation=description limit=8
@pair plan.pair goal=$goal left=$left right=$right
@other plan.step goal=$goal method=$method.lookup operation=lookup label="Ada Rivera" relation=description limit=8
@left.result tool.result status=missing step=$left label="Café Meridian" relation=description
@other.result tool.result status=unavailable step=$other label="Ada Rivera" relation=description
```

## Result

### Variant 1

```sop
# empty
```
