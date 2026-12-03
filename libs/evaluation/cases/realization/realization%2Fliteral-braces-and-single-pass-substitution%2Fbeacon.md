---
id: "realization/literal-braces-and-single-pass-substitution/beacon"
stage: "realization"
family: "literal-braces-and-single-pass-substitution"
origin: "eval/stages/cases.mjs#realization/literal-braces-and-single-pass-substitution/beacon"
inputOrder: ["clause","goal","method.lookup","step","request","result","template.literal","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.literal cnl.template status=found pattern="{value} [{UNBOUND}]"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel. {label}"
@request.render cnl.render input=$result input=$template.literal
```

## Result

### Variant 1

```sop
@expected chat.reply text="The beacon marks the eastern channel. {label} [{UNBOUND}]" result=found source=$result template=$template.literal
```
