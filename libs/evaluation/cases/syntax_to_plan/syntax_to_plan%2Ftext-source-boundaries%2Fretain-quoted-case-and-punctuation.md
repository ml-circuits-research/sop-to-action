---
id: "syntax_to_plan/text-source-boundaries/retain-quoted-case-and-punctuation"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/text-source-boundaries/retain-quoted-case-and-punctuation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@act syntax.clause form=imperative verb="Repeat" complement=$object
@object syntax.nominal head="Quiet, please!"
@turn.input turn.input text="Repeat: \"Quiet, please!\"."
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Repeat"
@turn.input.span.2 turn.lexical_span turn=$turn.input source=$object field=head occurrence=1 first=1 last=2 start=9 last_start=16 penultimate_end=14 end=22 text="Quiet, please"
@arg.1 tool.action_argument_source role=$action.repeat.payload owner=$object anchor=$turn.input.span.2 codec=quoted
@layout.initial tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default header=$turn.input.span.1 argument=$arg.1 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$turn.input.span.1 input=$action.repeat.payload input=$object input=$turn.input.span.2
@layout.initial.result tool.action_layout_result query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act status=verified input_text="Repeat: \"Quiet, please!\"." value=$layout.initial.value.0 anchor=$layout.initial.anchor.0 anchor=$layout.initial.anchor.1
@layout.initial.value.0 tool.action_source_value query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.1 role=$action.repeat.payload owner=$object anchor=$turn.input.span.2 codec=quoted start=9 end=23 container_start=8 container_end=24 text="Quiet, please!"
@layout.initial.anchor.0 tool.action_source_anchor turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Repeat" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.1 owner_value="Repeat"
@layout.initial.anchor.1 tool.action_source_anchor turn=$turn.input source=$object field=head occurrence=1 first=1 last=2 start=9 last_start=16 penultimate_end=14 end=22 text="Quiet, please" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.2 owner_value="Quiet, please!"
@receipt.layout.initial exec.receipt scope=syntax_to_semantics operation=tool.verify_action_layout activation=layout.initial writes=layout.initial.result writes=layout.initial.value.0 writes=layout.initial.anchor.0 writes=layout.initial.anchor.1
@layout.rechecked tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default header=$turn.input.span.1 argument=$arg.1 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$turn.input.span.1 input=$action.repeat.payload input=$object input=$turn.input.span.2
@layout.rechecked.result tool.action_layout_result query=$layout.rechecked turn=$turn.input policy=$action.layout.default action=$act status=verified input_text="Repeat: \"Quiet, please!\"." value=$layout.rechecked.value.0 anchor=$layout.rechecked.anchor.0 anchor=$layout.rechecked.anchor.1
@layout.rechecked.value.0 tool.action_source_value query=$layout.rechecked turn=$turn.input policy=$action.layout.default action=$act layout=$layout.rechecked.result argument=$arg.1 role=$action.repeat.payload owner=$object anchor=$turn.input.span.2 codec=quoted start=9 end=23 container_start=8 container_end=24 text="Quiet, please!"
@layout.rechecked.anchor.0 tool.action_source_anchor turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Repeat" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.1 owner_value="Repeat"
@layout.rechecked.anchor.1 tool.action_source_anchor turn=$turn.input source=$object field=head occurrence=1 first=1 last=2 start=9 last_start=16 penultimate_end=14 end=22 text="Quiet, please" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.2 owner_value="Quiet, please!"
@receipt.layout.rechecked exec.receipt scope=expression_analysis operation=tool.verify_action_layout activation=layout.rechecked writes=layout.rechecked.result writes=layout.rechecked.value.0 writes=layout.rechecked.anchor.0 writes=layout.rechecked.anchor.1
@verified ground.application_verified turn=$turn.input clause=$act frame=$action.repeat mapping=$action.repeat.ports query=$layout.initial layout=$layout.initial.result first=$layout.initial.value.0 recheck=$layout.rechecked.result family=text operation=repeat input_text="Repeat: \"Quiet, please!\"." object=$layout.initial.value.0 argument=$arg.1 header=$turn.input.span.1 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$turn.input.span.1 input=$action.repeat.payload input=$object input=$turn.input.span.2
@value.proof.1 ground.application_value_proof origin=$layout.initial.value.0 query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.1 role=$action.repeat.payload owner=$object anchor=$turn.input.span.2 codec=quoted start=9 end=23 container_start=8 container_end=24 text="Quiet, please!"
@anchor.proof.1 ground.application_anchor_proof turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Repeat" origin=$turn.input.span.1 query=$layout.initial layout=$layout.initial.result owner_value="Repeat"
@anchor.proof.2 ground.application_anchor_proof turn=$turn.input source=$object field=head occurrence=1 first=1 last=2 start=9 last_start=16 penultimate_end=14 end=22 text="Quiet, please" origin=$turn.input.span.2 query=$layout.initial layout=$layout.initial.result owner_value="Quiet, please!"
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$act mode=repeat text="Quiet, please!"
```
