---
id: "tool_execution/source-reshape/count-mismatch-publishes-no-partial-text"
stage: "tool_execution"
family: "source-reshape"
origin: "eval/stages/reshape-cases.mjs#tool_execution/source-reshape/count-mismatch-publishes-no-partial-text"
variants: [{"name":"Expected output","mode":"pattern","absent":{"result":["value","unit"]}}]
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
@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$fixture.method
```

## Result

### Variant 1

```sop
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_count_mismatch
```
