---
id: "result_to_reply/reshape-planning/verified-layout-result-renders-verbatim-value"
stage: "result_to_reply"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#result_to_reply/reshape-planning/verified-layout-result-renders-verbatim-value"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this report as two bullet points: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=41 start=43 end=85 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Reformat" complement=$object
@object syntax.nominal head="report" dependent="this"
@layout syntax.relation from=$clause to=$format marker="as"
@format syntax.nominal head="points" dependent="two" dependent="bullet"
@goal plan.reshape_goal source=$passage clause=$clause input_unit=sentence output_layout=bullet_lines count=2
@reshape.method.bullets plan.reshape_method input_unit=sentence output_layout=bullet_lines effect_property=wording effect_equivalence=exact_ordered_payload
@reshape.method.paragraph plan.reshape_method input_unit=numbered_line output_layout=single_paragraph effect_property=wording effect_equivalence=exact_ordered_payload

@step plan.reshape_step source=$passage goal=$goal method=$reshape.method.bullets input_unit=sentence output_layout=bullet_lines count=2
@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$reshape.method.bullets
@first tool.reshape_unit source=$passage source_start=43 source_end=58 output_start=2 output_end=17 text="The fog lifted."
@second tool.reshape_unit source=$passage source_start=59 source_end=85 output_start=20 output_end=46 text="The second ferry departed."
@result tool.reshape_result invocation=$call step=$step source=$passage status=reshape_found value="- The fog lifted.\n- The second ferry departed." unit=$first unit=$second
@receipt.call exec.receipt activation=call operation=tool.reshape scope=tool_execution writes=first writes=second writes=result
@verify tool.verify_span_map context=$span.map.bullets source=$passage turn=$turn result=$result invocation=$call receipt=$receipt.call unit=$first unit=$second input=$span.map.bullets input=$passage input=$turn input=$result input=$call input=$receipt.call input=$first input=$second
@receipt.verify exec.receipt activation=verify operation=tool.verify_span_map scope=effect_verification writes=map
@map tool.span_map_result invocation=$verify source=$passage result=$result status=verified unit=$first unit=$second
```

## Result

### Variant 1

```sop
@render cnl.render input=$result input=$reshape.found
```
