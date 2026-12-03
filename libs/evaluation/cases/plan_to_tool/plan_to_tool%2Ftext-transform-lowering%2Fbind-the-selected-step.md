---
id: "plan_to_tool/text-transform-lowering/bind-the-selected-step"
stage: "plan_to_tool"
family: "text-transform-lowering"
origin: "eval/stages/computation-cases.mjs#plan_to_tool/text-transform-lowering/bind-the-selected-step"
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
```

## Result

### Variant 1

```sop
@call tool.text_transform input=$step
```
