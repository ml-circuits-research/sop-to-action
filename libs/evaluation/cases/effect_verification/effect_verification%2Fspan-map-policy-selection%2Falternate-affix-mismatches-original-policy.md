---
id: "effect_verification/span-map-policy-selection/alternate-affix-mismatches-original-policy"
stage: "effect_verification"
family: "span-map-policy-selection"
origin: "independent contract fixture: span-map-policy-selection"
variants: [{"name":"Expected output","mode":"pattern","absent":{"verification":["unit"]}}]
---

## Context

```sop
@reshape.method.bullets plan.reshape_method input_unit=sentence output_layout=bullet_lines effect_property=wording effect_equivalence=exact_ordered_payload
@reshape.method.paragraph plan.reshape_method input_unit=numbered_line output_layout=single_paragraph effect_property=wording effect_equivalence=exact_ordered_payload

@q syntax.clause form=imperative verb="Reformat"
@goal plan.reshape_goal source=$passage clause=$q input_unit=sentence output_layout=bullet_lines count=2
@step plan.reshape_step source=$passage goal=$goal method=$reshape.method.bullets input_unit=sentence output_layout=bullet_lines count=2
@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$reshape.method.bullets
@receipt.call exec.receipt scope=tool_execution operation=tool.reshape activation=call writes=result writes=unit.0 writes=unit.1
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_found value="• Quay closed.\n• Use the east gate." unit=$unit.0 unit=$unit.1
@unit.0 tool.reshape_unit source=$passage source_start=27 source_end=39 output_start=2 output_end=14 text="Quay closed."
@unit.1 tool.reshape_unit source=$passage source_start=40 source_end=58 output_start=17 output_end=35 text="Use the east gate."
```

## Request

```sop
@turn turn.input text="Reformat as bullet points: Quay closed. Use the east gate."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=25 start=27 end=58 text="Quay closed. Use the east gate."
```

## Result

### Variant 1

```sop
@verification tool.span_map_result source=$passage result=$result status=invalid
```
