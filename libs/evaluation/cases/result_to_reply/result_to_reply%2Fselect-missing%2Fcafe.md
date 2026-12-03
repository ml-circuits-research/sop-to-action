---
id: "result_to_reply/select-missing/cafe"
stage: "result_to_reply"
family: "select-missing"
origin: "eval/stages/cases.mjs#result_to_reply/select-missing/cafe"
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
@goal plan.goal source=$clause label="Café Meridian" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
@request tool.lookup input=$step
@result tool.result status=missing step=$step label="Café Meridian" relation=description
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.missing
```
