---
id: "result_to_reply/select-ambiguous/harbor"
stage: "result_to_reply"
family: "select-ambiguous"
origin: "eval/stages/cases.mjs#result_to_reply/select-ambiguous/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is North Harbor?"
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
@request tool.lookup input=$step
@result tool.result status=ambiguous step=$step label="North Harbor" relation=description evidence=$record.one evidence=$record.two
@record.one kb.record label="North Harbor" relation=description value="A sheltered harbor near the lighthouse." source=fixture source_id="fixture:record.one"
@record.two kb.record label="North Harbor" relation=description value="A conflicting entry from Amelia Reed." source=archive source_id="fixture:record.two"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.ambiguity
```
