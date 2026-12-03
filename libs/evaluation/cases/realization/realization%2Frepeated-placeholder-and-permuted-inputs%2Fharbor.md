---
id: "realization/repeated-placeholder-and-permuted-inputs/harbor"
stage: "realization"
family: "repeated-placeholder-and-permuted-inputs"
origin: "eval/stages/cases.mjs#realization/repeated-placeholder-and-permuted-inputs/harbor"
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
@result tool.result status=missing step=$step label="North Harbor" relation=description
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="North Harbor" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
@request tool.lookup input=$step
```

## Result

### Variant 1

```sop
@expected chat.reply text="[North Harbor] description for [North Harbor]" result=missing source=$result template=$template.custom
```
