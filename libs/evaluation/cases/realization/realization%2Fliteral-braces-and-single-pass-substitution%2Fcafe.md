---
id: "realization/literal-braces-and-single-pass-substitution/cafe"
stage: "realization"
family: "literal-braces-and-single-pass-substitution"
origin: "eval/stages/cases.mjs#realization/literal-braces-and-single-pass-substitution/cafe"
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
@goal plan.goal source=$clause label="Café Meridian" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Café Meridian" relation=description limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="Café Meridian" relation=description value="The café serves “house blend” coffee. {label}"
@request.render cnl.render input=$result input=$template.literal
```

## Result

### Variant 1

```sop
@expected chat.reply text="The café serves “house blend” coffee. {label} [{UNBOUND}]" result=found source=$result template=$template.literal
```
