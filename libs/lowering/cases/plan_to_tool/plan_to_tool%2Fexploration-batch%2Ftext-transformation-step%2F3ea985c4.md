---
id: "plan_to_tool/exploration-batch/text-transformation-step/3ea985c4"
stage: "plan_to_tool"
family: "text-transformation-step"
origin: "eval/stages/computation-cases.mjs#plan_to_tool/text-transform-lowering/bind-the-selected-step; intervention removes plan.text_step with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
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
```

## Checks

### Forbidden

```sop
@unlicensed tool.text_transform
```
