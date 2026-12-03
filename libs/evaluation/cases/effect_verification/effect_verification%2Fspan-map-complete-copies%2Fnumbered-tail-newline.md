---
id: "effect_verification/span-map-complete-copies/numbered-tail-newline"
stage: "effect_verification"
family: "span-map-complete-copies"
origin: "independent contract fixture: span-map-complete-copies"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@reshape.method.bullets plan.reshape_method input_unit=sentence output_layout=bullet_lines effect_property=wording effect_equivalence=exact_ordered_payload
@reshape.method.paragraph plan.reshape_method input_unit=numbered_line output_layout=single_paragraph effect_property=wording effect_equivalence=exact_ordered_payload

@q syntax.clause form=imperative verb="Reformat"
@goal plan.reshape_goal source=$passage clause=$q input_unit=numbered_line output_layout=single_paragraph
@step plan.reshape_step source=$passage goal=$goal method=$reshape.method.paragraph input_unit=numbered_line output_layout=single_paragraph
@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$reshape.method.paragraph
@receipt.call exec.receipt scope=tool_execution operation=tool.reshape activation=call writes=result writes=unit.0 writes=unit.1
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_found value="Mira entered. Nora left." unit=$unit.0 unit=$unit.1
@unit.0 tool.reshape_unit source=$passage source_start=43 source_end=56 output_start=0 output_end=13 text="Mira entered."
@unit.1 tool.reshape_unit source=$passage source_start=61 source_end=71 output_start=14 output_end=24 text="Nora left."
```

## Request

```sop
@turn turn.input text="Join this numbered list in a paragraph: 1) Mira entered.\r\n2) Nora left.\n"
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=38 start=40 end=72 text="1) Mira entered.\r\n2) Nora left.\n"
```

## Result

### Variant 1

```sop
@verification tool.span_map_result source=$passage result=$result status=verified unit=$unit.0 unit=$unit.1
```
