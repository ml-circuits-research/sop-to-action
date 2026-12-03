---
id: "tool_execution/text-transform-native/count-nonoverlapping"
stage: "tool_execution"
family: "text-transform-native"
origin: "eval/stages/computation-cases.mjs#tool_execution/text-transform-native/count-nonoverlapping"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@say syntax.clause form=imperative verb="Count"
@turn.input turn.input text="Count occurrences of \"aa\" in \"aaaaa\"."
@goal plan.text_goal source=$turn.input syntax=$say mode=count text="aaaaa" argument="aa"
@step plan.text_step goal=$goal mode=count text="aaaaa" argument="aa"
@call tool.text_transform input=$step
```

## Result

### Variant 1

```sop
@result tool.text_result step=$step status=found value="2"
```
