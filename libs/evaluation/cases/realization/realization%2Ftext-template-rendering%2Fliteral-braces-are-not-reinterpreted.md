---
id: "realization/text-template-rendering/literal-braces-are-not-reinterpreted"
stage: "realization"
family: "text-template-rendering"
origin: "eval/stages/computation-cases.mjs#realization/text-template-rendering/literal-braces-are-not-reinterpreted"
inputOrder: ["say","body","turn.input","goal","step","result","chosen","render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@chosen cnl.template status=found pattern="{value}"
```

## Request

```sop
@say syntax.clause form=imperative verb="Repeat" complement=$body
@body syntax.nominal head="literal"
@turn.input turn.input text="Repeat: “Quiet, please!”"
@goal plan.text_goal source=$turn.input syntax=$say mode=repeat text="Quiet, please!"
@step plan.text_step goal=$goal mode=repeat text="Quiet, please!"
@result tool.text_result step=$step status=found value="{value} says \"hello\"."
@render cnl.render input=$result input=$chosen
```

## Result

### Variant 1

```sop
@reply chat.reply source=$result template=$chosen result=found text="{value} says \"hello\"."
```
