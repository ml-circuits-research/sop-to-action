---
id: "realization/repeated-placeholder-and-permuted-inputs/library"
stage: "realization"
family: "repeated-placeholder-and-permuted-inputs"
origin: "eval/stages/cases.mjs#realization/repeated-placeholder-and-permuted-inputs/library"
inputOrder: ["request.render","template.custom","result","clause","goal","method.lookup","step","request"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.custom cnl.template status=missing pattern="[{label}] {relation} for [{label}]"
```

## Request

```sop
@request.render cnl.render input=$template.custom input=$result
@result tool.result status=missing step=$step label="Maple Street Public Library" relation=founded
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Maple Street Public Library" relation=founded
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Maple Street Public Library" relation=founded limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected chat.reply text="[Maple Street Public Library] founded for [Maple Street Public Library]" result=missing source=$result template=$template.custom
```
