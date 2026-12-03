---
id: "tool_execution/exploration-batch/text-tool-invocation/8636dffc"
stage: "tool_execution"
family: "text-tool-invocation"
origin: "eval/stages/computation-cases.mjs#tool_execution/text-transform-native/count-nonoverlapping; intervention removes tool.text_transform with its dependent input closure"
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
@step plan.text_step goal=$goal mode=count text="aaaaa" argument="aa"
```

## Checks

### Forbidden

```sop
@unlicensed tool.text_result
```
