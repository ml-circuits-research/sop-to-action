---
id: "tool_execution/source-reshape/sentence-bullets-preserve-occurrences"
stage: "tool_execution"
family: "source-reshape"
origin: "eval/stages/reshape-cases.mjs#tool_execution/source-reshape/sentence-bullets-preserve-occurrences"
variants: [{"name":"Expected output","mode":"pattern"}]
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
@goal plan.reshape_goal clause=$clause source=$passage input_unit=sentence output_layout=bullet_lines count=2
@fixture.method plan.reshape_method input_unit=sentence output_layout=bullet_lines
@step plan.reshape_step goal=$goal method=$fixture.method source=$passage input_unit=sentence output_layout=bullet_lines count=2
@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$fixture.method
```

## Result

### Variant 1

```sop
@unit0 tool.reshape_unit source=$passage source_start=23 source_end=40 output_start=2 output_end=19 text="Move 💡 to bay 2."
@unit1 tool.reshape_unit source=$passage source_start=41 source_end=58 output_start=22 output_end=39 text="Move 💡 to bay 2."
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_found value="- Move 💡 to bay 2.\n- Move 💡 to bay 2." unit=$unit0 unit=$unit1
```
