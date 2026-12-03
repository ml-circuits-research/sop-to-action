---
id: "effect_verification/span-map-complete-copies/numbered-multidigit-ordinals"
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
@receipt.call exec.receipt scope=tool_execution operation=tool.reshape activation=call writes=result writes=unit.0 writes=unit.1 writes=unit.2 writes=unit.3 writes=unit.4 writes=unit.5 writes=unit.6 writes=unit.7 writes=unit.8 writes=unit.9 writes=unit.10 writes=unit.11
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_found value="Station 1. Station 2. Station 3. Station 4. Station 5. Station 6. Station 7. Station 8. Station 9. Station 10. Station 11. Station 12." unit=$unit.0 unit=$unit.1 unit=$unit.2 unit=$unit.3 unit=$unit.4 unit=$unit.5 unit=$unit.6 unit=$unit.7 unit=$unit.8 unit=$unit.9 unit=$unit.10 unit=$unit.11
@unit.0 tool.reshape_unit source=$passage source_start=43 source_end=53 output_start=0 output_end=10 text="Station 1."
@unit.1 tool.reshape_unit source=$passage source_start=57 source_end=67 output_start=11 output_end=21 text="Station 2."
@unit.2 tool.reshape_unit source=$passage source_start=71 source_end=81 output_start=22 output_end=32 text="Station 3."
@unit.3 tool.reshape_unit source=$passage source_start=85 source_end=95 output_start=33 output_end=43 text="Station 4."
@unit.4 tool.reshape_unit source=$passage source_start=99 source_end=109 output_start=44 output_end=54 text="Station 5."
@unit.5 tool.reshape_unit source=$passage source_start=113 source_end=123 output_start=55 output_end=65 text="Station 6."
@unit.6 tool.reshape_unit source=$passage source_start=127 source_end=137 output_start=66 output_end=76 text="Station 7."
@unit.7 tool.reshape_unit source=$passage source_start=141 source_end=151 output_start=77 output_end=87 text="Station 8."
@unit.8 tool.reshape_unit source=$passage source_start=155 source_end=165 output_start=88 output_end=98 text="Station 9."
@unit.9 tool.reshape_unit source=$passage source_start=170 source_end=181 output_start=99 output_end=110 text="Station 10."
@unit.10 tool.reshape_unit source=$passage source_start=186 source_end=197 output_start=111 output_end=122 text="Station 11."
@unit.11 tool.reshape_unit source=$passage source_start=202 source_end=213 output_start=123 output_end=134 text="Station 12."
```

## Request

```sop
@turn turn.input text="Join this numbered list in a paragraph: 1) Station 1.\n2) Station 2.\n3) Station 3.\n4) Station 4.\n5) Station 5.\n6) Station 6.\n7) Station 7.\n8) Station 8.\n9) Station 9.\n10) Station 10.\n11) Station 11.\n12) Station 12."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=38 start=40 end=213 text="1) Station 1.\n2) Station 2.\n3) Station 3.\n4) Station 4.\n5) Station 5.\n6) Station 6.\n7) Station 7.\n8) Station 8.\n9) Station 9.\n10) Station 10.\n11) Station 11.\n12) Station 12."
```

## Result

### Variant 1

```sop
@verification tool.span_map_result source=$passage result=$result status=verified unit=$unit.0 unit=$unit.1 unit=$unit.2 unit=$unit.3 unit=$unit.4 unit=$unit.5 unit=$unit.6 unit=$unit.7 unit=$unit.8 unit=$unit.9 unit=$unit.10 unit=$unit.11
```
