---
id: "syntax_to_plan/action-application/literal-owned-outer-modifier-and-inner-relation"
stage: "syntax_to_plan"
family: "action-application"
origin: "eval/stages/action-application-cases.mjs#syntax_to_plan/action-application/literal-owned-outer-modifier-and-inner-relation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@act syntax.clause form=imperative verb="Count" complement=$object modifier="then"
@object syntax.nominal head="fern"
@edge syntax.relation marker="in" from=$act to=$target
@target syntax.nominal head="fern"
@echo syntax.nominal head="fern"
@inner syntax.relation from=$target to=$echo
@turn.input turn.input text="Count \"fern\" in \"fern then fern\"."
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Count"
@turn.input.span.2 turn.lexical_span turn=$turn.input source=$act field=modifier occurrence=1 first=4 last=4 start=22 last_start=22 end=26 text="then"
@turn.input.span.3 turn.lexical_span turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=7 last_start=7 end=11 text="fern"
@turn.input.span.4 turn.lexical_span turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=13 last_start=13 end=15 text="in"
@turn.input.span.5 turn.lexical_span turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=17 last_start=17 end=21 text="fern"
@turn.input.span.6 turn.lexical_span turn=$turn.input source=$echo field=head occurrence=1 first=5 last=5 start=27 last_start=27 end=31 text="fern"
@arg.1 tool.action_argument_source role=$action.count.needle owner=$object anchor=$turn.input.span.3 codec=quoted
@arg.2 tool.action_argument_source role=$action.count.haystack owner=$target anchor=$turn.input.span.5 codec=quoted
@layout.initial tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default header=$turn.input.span.1 header=$turn.input.span.4 inspect=$turn.input.span.2 inspect=$turn.input.span.6 argument=$arg.1 argument=$arg.2 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$arg.2 input=$turn.input.span.1 input=$turn.input.span.4 input=$action.count.needle input=$action.count.haystack input=$object input=$target input=$turn.input.span.3 input=$turn.input.span.5 input=$edge input=$turn.input.span.2 input=$turn.input.span.6 input=$echo
@layout.initial.result tool.action_layout_result query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act status=verified input_text="Count \"fern\" in \"fern then fern\"." value=$layout.initial.value.0 value=$layout.initial.value.1 anchor=$layout.initial.anchor.0 anchor=$layout.initial.anchor.1 anchor=$layout.initial.anchor.2 anchor=$layout.initial.anchor.3 anchor=$layout.initial.anchor.4 anchor=$layout.initial.anchor.5
@layout.initial.value.0 tool.action_source_value query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.1 role=$action.count.needle owner=$object anchor=$turn.input.span.3 codec=quoted start=7 end=11 container_start=6 container_end=12 text="fern"
@layout.initial.value.1 tool.action_source_value query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.2 role=$action.count.haystack owner=$target anchor=$turn.input.span.5 codec=quoted start=17 end=31 container_start=16 container_end=32 text="fern then fern" support=$turn.input.span.2 support=$turn.input.span.6
@layout.initial.anchor.0 tool.action_source_anchor turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Count" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.1 owner_value="Count"
@layout.initial.anchor.1 tool.action_source_anchor turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=13 last_start=13 end=15 text="in" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.4 owner_value="in"
@layout.initial.anchor.2 tool.action_source_anchor turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=7 last_start=7 end=11 text="fern" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.3 owner_value="fern"
@layout.initial.anchor.3 tool.action_source_anchor turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=17 last_start=17 end=21 text="fern" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.5 owner_value="fern"
@layout.initial.anchor.4 tool.action_source_anchor turn=$turn.input source=$act field=modifier occurrence=1 first=4 last=4 start=22 last_start=22 end=26 text="then" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.2 owner_value="then"
@layout.initial.anchor.5 tool.action_source_anchor turn=$turn.input source=$echo field=head occurrence=1 first=5 last=5 start=27 last_start=27 end=31 text="fern" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.6 owner_value="fern"
@receipt.layout.initial exec.receipt scope=syntax_to_semantics operation=tool.verify_action_layout activation=layout.initial writes=layout.initial.result writes=layout.initial.value.0 writes=layout.initial.value.1 writes=layout.initial.anchor.0 writes=layout.initial.anchor.1 writes=layout.initial.anchor.2 writes=layout.initial.anchor.3 writes=layout.initial.anchor.4 writes=layout.initial.anchor.5
@layout.rechecked tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default header=$turn.input.span.1 header=$turn.input.span.4 inspect=$turn.input.span.2 inspect=$turn.input.span.6 argument=$arg.1 argument=$arg.2 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$arg.2 input=$turn.input.span.1 input=$turn.input.span.4 input=$action.count.needle input=$action.count.haystack input=$object input=$target input=$turn.input.span.3 input=$turn.input.span.5 input=$edge input=$turn.input.span.2 input=$turn.input.span.6 input=$echo
@layout.rechecked.result tool.action_layout_result query=$layout.rechecked turn=$turn.input policy=$action.layout.default action=$act status=verified input_text="Count \"fern\" in \"fern then fern\"." value=$layout.rechecked.value.0 value=$layout.rechecked.value.1 anchor=$layout.rechecked.anchor.0 anchor=$layout.rechecked.anchor.1 anchor=$layout.rechecked.anchor.2 anchor=$layout.rechecked.anchor.3 anchor=$layout.rechecked.anchor.4 anchor=$layout.rechecked.anchor.5
@layout.rechecked.value.0 tool.action_source_value query=$layout.rechecked turn=$turn.input policy=$action.layout.default action=$act layout=$layout.rechecked.result argument=$arg.1 role=$action.count.needle owner=$object anchor=$turn.input.span.3 codec=quoted start=7 end=11 container_start=6 container_end=12 text="fern"
@layout.rechecked.value.1 tool.action_source_value query=$layout.rechecked turn=$turn.input policy=$action.layout.default action=$act layout=$layout.rechecked.result argument=$arg.2 role=$action.count.haystack owner=$target anchor=$turn.input.span.5 codec=quoted start=17 end=31 container_start=16 container_end=32 text="fern then fern" support=$turn.input.span.2 support=$turn.input.span.6
@layout.rechecked.anchor.0 tool.action_source_anchor turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Count" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.1 owner_value="Count"
@layout.rechecked.anchor.1 tool.action_source_anchor turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=13 last_start=13 end=15 text="in" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.4 owner_value="in"
@layout.rechecked.anchor.2 tool.action_source_anchor turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=7 last_start=7 end=11 text="fern" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.3 owner_value="fern"
@layout.rechecked.anchor.3 tool.action_source_anchor turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=17 last_start=17 end=21 text="fern" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.5 owner_value="fern"
@layout.rechecked.anchor.4 tool.action_source_anchor turn=$turn.input source=$act field=modifier occurrence=1 first=4 last=4 start=22 last_start=22 end=26 text="then" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.2 owner_value="then"
@layout.rechecked.anchor.5 tool.action_source_anchor turn=$turn.input source=$echo field=head occurrence=1 first=5 last=5 start=27 last_start=27 end=31 text="fern" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.6 owner_value="fern"
@receipt.layout.rechecked exec.receipt scope=expression_analysis operation=tool.verify_action_layout activation=layout.rechecked writes=layout.rechecked.result writes=layout.rechecked.value.0 writes=layout.rechecked.value.1 writes=layout.rechecked.anchor.0 writes=layout.rechecked.anchor.1 writes=layout.rechecked.anchor.2 writes=layout.rechecked.anchor.3 writes=layout.rechecked.anchor.4 writes=layout.rechecked.anchor.5
@verified ground.application_verified turn=$turn.input clause=$act frame=$action.count mapping=$action.count.ports query=$layout.initial layout=$layout.initial.result first=$layout.initial.value.1 second=$layout.initial.value.0 recheck=$layout.rechecked.result family=text operation=count input_text="Count \"fern\" in \"fern then fern\"." object=$layout.initial.value.0 marked=$layout.initial.value.1 argument=$arg.1 argument=$arg.2 header=$turn.input.span.1 header=$turn.input.span.4 inspect=$turn.input.span.2 inspect=$turn.input.span.6 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$arg.2 input=$turn.input.span.1 input=$turn.input.span.4 input=$action.count.needle input=$action.count.haystack input=$object input=$target input=$turn.input.span.3 input=$turn.input.span.5 input=$edge input=$turn.input.span.2 input=$turn.input.span.6 input=$echo
@value.proof.1 ground.application_value_proof origin=$layout.initial.value.0 query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.1 role=$action.count.needle owner=$object anchor=$turn.input.span.3 codec=quoted start=7 end=11 container_start=6 container_end=12 text="fern"
@value.proof.2 ground.application_value_proof origin=$layout.initial.value.1 query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.2 role=$action.count.haystack owner=$target anchor=$turn.input.span.5 codec=quoted start=17 end=31 container_start=16 container_end=32 text="fern then fern" support=$turn.input.span.2 support=$turn.input.span.6
@anchor.proof.1 ground.application_anchor_proof turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Count" origin=$turn.input.span.1 query=$layout.initial layout=$layout.initial.result owner_value="Count"
@anchor.proof.2 ground.application_anchor_proof turn=$turn.input source=$act field=modifier occurrence=1 first=4 last=4 start=22 last_start=22 end=26 text="then" origin=$turn.input.span.2 query=$layout.initial layout=$layout.initial.result owner_value="then"
@anchor.proof.3 ground.application_anchor_proof turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=7 last_start=7 end=11 text="fern" origin=$turn.input.span.3 query=$layout.initial layout=$layout.initial.result owner_value="fern"
@anchor.proof.4 ground.application_anchor_proof turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=13 last_start=13 end=15 text="in" origin=$turn.input.span.4 query=$layout.initial layout=$layout.initial.result owner_value="in"
@anchor.proof.5 ground.application_anchor_proof turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=17 last_start=17 end=21 text="fern" origin=$turn.input.span.5 query=$layout.initial layout=$layout.initial.result owner_value="fern"
@anchor.proof.6 ground.application_anchor_proof turn=$turn.input source=$echo field=head occurrence=1 first=5 last=5 start=27 last_start=27 end=31 text="fern" origin=$turn.input.span.6 query=$layout.initial layout=$layout.initial.result owner_value="fern"
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$act mode=count text="fern then fern" argument="fern"
```
