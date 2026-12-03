---
id: "realization/render-ambiguous/greenhouse"
stage: "realization"
family: "render-ambiguous"
origin: "eval/stages/cases.mjs#realization/render-ambiguous/greenhouse"
inputOrder: ["clause","goal","method.lookup","step","request","result","record.one","record.two","template.ambiguity","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.ambiguity cnl.template status=ambiguous pattern="I found several matches for {label}. Which one did you mean?"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@request tool.lookup input=$step
@result tool.result status=ambiguous step=$step label="East-Side Greenhouse" relation=coordinates evidence=$record.one evidence=$record.two
@record.one kb.record label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses." source=fixture source_id="fixture:record.one"
@record.two kb.record label="East-Side Greenhouse" relation=coordinates value="A conflicting entry from Samira Lloyd." source=archive source_id="fixture:record.two"
@request.render cnl.render input=$result input=$template.ambiguity
```

## Result

### Variant 1

```sop
@expected chat.reply text="I found several matches for East-Side Greenhouse. Which one did you mean?" result=ambiguous source=$result template=$template.ambiguity
```
