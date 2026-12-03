---
id: "result_to_reply/select-ambiguous/cafe"
stage: "result_to_reply"
family: "select-ambiguous"
origin: "eval/stages/cases.mjs#result_to_reply/select-ambiguous/cafe"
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
@result tool.result status=ambiguous step=$step label="Café Meridian" relation=description evidence=$record.one evidence=$record.two
@record.one kb.record label="Café Meridian" relation=description value="The café serves “house blend” coffee." source=fixture source_id="fixture:record.one"
@record.two kb.record label="Café Meridian" relation=description value="A conflicting entry from Ada Rivera." source=archive source_id="fixture:record.two"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$result input=$template.ambiguity
```
