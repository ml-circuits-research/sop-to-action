---
id: "tool_execution/source-reshape/mixed-list-markers"
stage: "tool_execution"
family: "source-reshape"
origin: "eval/stages/reshape-cases.mjs#tool_execution/source-reshape/mixed-list-markers"
variants: [{"name":"Expected output","mode":"pattern","absent":{"result":["value","unit"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this source:\r\n1. Move it.\n2) Secure it."
@passage turn.passage turn=$turn boundary="fixture" directive_end=20 start=23 end=48 text="1. Move it.\n2) Secure it."
@clause syntax.clause form=imperative verb="Reformat"
@goal plan.reshape_goal clause=$clause source=$passage input_unit=numbered_line output_layout=single_paragraph
@fixture.method plan.reshape_method input_unit=numbered_line output_layout=single_paragraph
@step plan.reshape_step goal=$goal method=$fixture.method source=$passage input_unit=numbered_line output_layout=single_paragraph
@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$fixture.method
```

## Result

### Variant 1

```sop
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_unsupported
```
