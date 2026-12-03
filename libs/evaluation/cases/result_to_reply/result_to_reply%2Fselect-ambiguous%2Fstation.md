---
id: "result_to_reply/select-ambiguous/station"
stage: "result_to_reply"
family: "select-ambiguous"
origin: "eval/stages/cases.mjs#result_to_reply/select-ambiguous/station"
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
@result tool.result status=ambiguous step=$step label="Alder Research Station" relation=coordinates evidence=$record.one evidence=$record.two
@record.one kb.record label="Alder Research Station" relation=coordinates value="A research station on an island." source=fixture source_id="fixture:record.one"
@record.two kb.record label="Alder Research Station" relation=coordinates value="A conflicting entry from Jonah Finch." source=archive source_id="fixture:record.two"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.ambiguity
```
