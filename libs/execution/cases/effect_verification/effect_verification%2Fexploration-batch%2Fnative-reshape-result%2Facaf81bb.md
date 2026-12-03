---
id: "effect_verification/exploration-batch/native-reshape-result/acaf81bb"
stage: "effect_verification"
family: "native-reshape-result"
origin: "eval/stages/reshape-planning-cases.mjs#effect_verification/reshape-planning/all-ordered-payload-is-independently-verified; intervention removes tool.reshape_result with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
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
@receipt.call exec.receipt activation=call operation=tool.reshape scope=tool_execution writes=first writes=second writes=result
```

## Checks

### Forbidden

```sop
@unlicensed tool.span_map_result
```
