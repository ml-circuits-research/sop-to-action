---
id: "result_to_reply/multiple-result-sources/station"
stage: "result_to_reply"
family: "multiple-result-sources"
origin: "eval/stages/cases.mjs#result_to_reply/multiple-result-sources/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Alder Research Station?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Alder Research Station" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Alder Research Station" relation=coordinates limit=8
@request tool.lookup input=$step
@second.result tool.result status=unavailable step=$step label="Alder Research Station" relation=coordinates
@first.result tool.result status=missing step=$step label="Alder Research Station" relation=coordinates
```

## Result

### Variant 1

```sop
@first cnl.render input=$first.result input=$template.missing
@second cnl.render input=$second.result input=$template.unavailable
```
