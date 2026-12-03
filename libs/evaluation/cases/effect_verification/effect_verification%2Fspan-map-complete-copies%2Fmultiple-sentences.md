---
id: "effect_verification/span-map-complete-copies/multiple-sentences"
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
@goal plan.reshape_goal source=$passage clause=$q input_unit=sentence output_layout=bullet_lines count=3
@step plan.reshape_step source=$passage goal=$goal method=$reshape.method.bullets input_unit=sentence output_layout=bullet_lines count=3
@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$reshape.method.bullets
@receipt.call exec.receipt scope=tool_execution operation=tool.reshape activation=call writes=result writes=unit.0 writes=unit.1 writes=unit.2
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_found value="- The fog lifted.\n- The ferry departed.\n- The quay cleared." unit=$unit.0 unit=$unit.1 unit=$unit.2
@unit.0 tool.reshape_unit source=$passage source_start=27 source_end=42 output_start=2 output_end=17 text="The fog lifted."
@unit.1 tool.reshape_unit source=$passage source_start=43 source_end=62 output_start=20 output_end=39 text="The ferry departed."
@unit.2 tool.reshape_unit source=$passage source_start=63 source_end=80 output_start=42 output_end=59 text="The quay cleared."
```

## Request

```sop
@turn turn.input text="Reformat as bullet points: The fog lifted. The ferry departed. The quay cleared."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=25 start=27 end=80 text="The fog lifted. The ferry departed. The quay cleared."
```

## Result

### Variant 1

```sop
@verification tool.span_map_result source=$passage result=$result status=verified unit=$unit.0 unit=$unit.1 unit=$unit.2
```
