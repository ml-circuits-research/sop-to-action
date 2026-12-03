---
id: "realization/literal-braces-and-single-pass-substitution/harbor"
stage: "realization"
family: "literal-braces-and-single-pass-substitution"
origin: "eval/stages/cases.mjs#realization/literal-braces-and-single-pass-substitution/harbor"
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
@goal plan.goal source=$clause label="North Harbor" relation=description
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="North Harbor" relation=description limit=8
@request tool.lookup input=$step
@result tool.result status=found step=$step label="North Harbor" relation=description value="A sheltered harbor near the lighthouse. {label}"
@request.render cnl.render input=$result input=$template.literal
```

## Result

### Variant 1

```sop
@expected chat.reply text="A sheltered harbor near the lighthouse. {label} [{UNBOUND}]" result=found source=$result template=$template.literal
```
