---
id: "effect_verification/span-map-rejects-incomplete-custody/omitted-nonwhitespace-at-tail"
stage: "effect_verification"
family: "span-map-rejects-incomplete-custody"
origin: "independent contract fixture: span-map-rejects-incomplete-custody"
variants: [{"name":"Expected output","mode":"pattern","absent":{"verification":["unit"]}}]
---

## Context

```sop
@reshape.method.bullets plan.reshape_method input_unit=sentence output_layout=bullet_lines effect_property=wording effect_equivalence=exact_ordered_payload
@reshape.method.paragraph plan.reshape_method input_unit=numbered_line output_layout=single_paragraph effect_property=wording effect_equivalence=exact_ordered_payload

@q syntax.clause form=imperative verb="Reformat"
@goal plan.reshape_goal source=$passage clause=$q input_unit=sentence output_layout=bullet_lines count=1
@step plan.reshape_step source=$passage goal=$goal method=$reshape.method.bullets input_unit=sentence output_layout=bullet_lines count=1
@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$reshape.method.bullets
@receipt.call exec.receipt scope=tool_execution operation=tool.reshape activation=call writes=result writes=unit.0
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_found value="- Cedar." unit=$unit.0
@unit.0 tool.reshape_unit source=$passage source_start=27 source_end=33 output_start=2 output_end=8 text="Cedar."
```

## Request

```sop
@turn turn.input text="Reformat as bullet points: Cedar. and then leave."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=25 start=27 end=49 text="Cedar. and then leave."
```

## Result

### Variant 1

```sop
@verification tool.span_map_result source=$passage result=$result status=invalid
```
