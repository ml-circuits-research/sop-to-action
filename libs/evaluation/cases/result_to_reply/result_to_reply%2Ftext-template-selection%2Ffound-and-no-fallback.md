---
id: "result_to_reply/text-template-selection/found-and-no-fallback"
stage: "result_to_reply"
family: "text-template-selection"
origin: "eval/stages/computation-cases.mjs#result_to_reply/text-template-selection/found-and-no-fallback"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@say syntax.clause form=imperative verb="Repeat" complement=$body
@body syntax.nominal head="literal"
@turn.input turn.input text="Repeat: “Quiet, please!”"
@goal plan.text_goal source=$turn.input syntax=$say mode=repeat text="Quiet, please!"
@step plan.text_step goal=$goal mode=repeat text="Quiet, please!"
@call tool.text_transform input=$step
@result tool.text_result step=$step status=found value="Quiet, please!"
```

## Result

### Variant 1

```sop
@render cnl.render input=$result input=$cnl.text_transform.found
```
