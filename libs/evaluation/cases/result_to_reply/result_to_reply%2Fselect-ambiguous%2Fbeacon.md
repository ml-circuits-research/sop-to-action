---
id: "result_to_reply/select-ambiguous/beacon"
stage: "result_to_reply"
family: "select-ambiguous"
origin: "eval/stages/cases.mjs#result_to_reply/select-ambiguous/beacon"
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
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
@request tool.lookup input=$step
@result tool.result status=ambiguous step=$step label="Beacon No. 7" relation=coordinates evidence=$record.one evidence=$record.two
@record.one kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.one"
@record.two kb.record label="Beacon No. 7" relation=coordinates value="A conflicting entry from Avery Chen." source=archive source_id="fixture:record.two"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.ambiguity
```
