---
id: "tool_execution/exploration-batch/reshape-invocation/1c78aa2c"
stage: "tool_execution"
family: "reshape-invocation"
origin: "eval/stages/reshape-cases.mjs#tool_execution/source-reshape/count-mismatch-publishes-no-partial-text; intervention removes tool.reshape with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this source:\r\nMove 💡 to bay 2. Move 💡 to bay 2."
@passage turn.passage turn=$turn boundary="fixture" directive_end=20 start=23 end=58 text="Move 💡 to bay 2. Move 💡 to bay 2."
@clause syntax.clause form=imperative verb="Reformat"
@goal plan.reshape_goal clause=$clause source=$passage input_unit=sentence output_layout=bullet_lines count=1
@fixture.method plan.reshape_method input_unit=sentence output_layout=bullet_lines
@step plan.reshape_step goal=$goal method=$fixture.method source=$passage input_unit=sentence output_layout=bullet_lines count=1
```

## Checks

### Forbidden

```sop
@unlicensed tool.reshape_result
```
