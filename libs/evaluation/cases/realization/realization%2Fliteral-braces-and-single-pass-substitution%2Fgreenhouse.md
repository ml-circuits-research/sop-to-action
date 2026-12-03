---
id: "realization/literal-braces-and-single-pass-substitution/greenhouse"
stage: "realization"
family: "literal-braces-and-single-pass-substitution"
origin: "eval/stages/cases.mjs#realization/literal-braces-and-single-pass-substitution/greenhouse"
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
@goal plan.goal source=$clause label="East-Side Greenhouse" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="East-Side Greenhouse" relation=coordinates limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="East-Side Greenhouse" relation=coordinates value="It grows orchids, ferns, and mosses. {label}"
@request.render cnl.render input=$result input=$template.literal
```

## Result

### Variant 1

```sop
@expected chat.reply text="It grows orchids, ferns, and mosses. {label} [{UNBOUND}]" result=found source=$result template=$template.literal
```
