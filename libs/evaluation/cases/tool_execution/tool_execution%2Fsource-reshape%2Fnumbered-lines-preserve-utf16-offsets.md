---
id: "tool_execution/source-reshape/numbered-lines-preserve-utf16-offsets"
stage: "tool_execution"
family: "source-reshape"
origin: "eval/stages/reshape-cases.mjs#tool_execution/source-reshape/numbered-lines-preserve-utf16-offsets"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this source:\r\n1. Move 💡 to bay 2.\r\n2. Seal crate 18."
@passage turn.passage turn=$turn boundary="fixture" directive_end=20 start=23 end=62 text="1. Move 💡 to bay 2.\r\n2. Seal crate 18."
@clause syntax.clause form=imperative verb="Reformat"
@goal plan.reshape_goal clause=$clause source=$passage input_unit=numbered_line output_layout=single_paragraph
@fixture.method plan.reshape_method input_unit=numbered_line output_layout=single_paragraph
@step plan.reshape_step goal=$goal method=$fixture.method source=$passage input_unit=numbered_line output_layout=single_paragraph
@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$fixture.method
```

## Result

### Variant 1

```sop
@unit0 tool.reshape_unit source=$passage source_start=26 source_end=43 output_start=0 output_end=17 text="Move 💡 to bay 2."
@unit1 tool.reshape_unit source=$passage source_start=48 source_end=62 output_start=18 output_end=32 text="Seal crate 18."
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_found value="Move 💡 to bay 2. Seal crate 18." unit=$unit0 unit=$unit1
```
