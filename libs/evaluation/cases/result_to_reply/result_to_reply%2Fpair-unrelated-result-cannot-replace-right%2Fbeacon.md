---
id: "result_to_reply/pair-unrelated-result-cannot-replace-right/beacon"
stage: "result_to_reply"
family: "pair-unrelated-result-cannot-replace-right"
origin: "eval/stages/cases.mjs#result_to_reply/pair-unrelated-result-cannot-replace-right/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Beacon No. 7?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates right_label="Avery Chen"
@method.lookup plan.method operation=lookup limit=8
@left plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
@right plan.step goal=$goal method=$method.lookup operation=lookup label="Avery Chen" relation=coordinates limit=8
@pair plan.pair goal=$goal left=$left right=$right
@other plan.step goal=$goal method=$method.lookup operation=lookup label="Avery Chen" relation=coordinates limit=8
@left.result tool.result status=missing step=$left label="Beacon No. 7" relation=coordinates
@other.result tool.result status=unavailable step=$other label="Avery Chen" relation=coordinates
```

## Result

### Variant 1

```sop
# empty
```
