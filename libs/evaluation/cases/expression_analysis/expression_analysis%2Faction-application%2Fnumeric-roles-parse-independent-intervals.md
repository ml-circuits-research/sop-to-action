---
id: "expression_analysis/action-application/numeric-roles-parse-independent-intervals"
stage: "expression_analysis"
family: "action-application"
origin: "eval/stages/action-application-cases.mjs#expression_analysis/action-application/numeric-roles-parse-independent-intervals"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@act syntax.clause form=imperative verb="Divide" complement=$object
@object syntax.nominal head="24"
@edge syntax.relation marker="by" from=$act to=$target
@target syntax.nominal head="6"
@turn.input turn.input text="Divide 24 by 6."
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Divide"
@turn.input.span.2 turn.lexical_span turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=7 last_start=7 end=9 text="24"
@turn.input.span.3 turn.lexical_span turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=10 last_start=10 end=12 text="by"
@turn.input.span.4 turn.lexical_span turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=13 last_start=13 end=14 text="6"
@arg.1 tool.action_argument_source role=$action.divide.dividend owner=$object anchor=$turn.input.span.2 codec=field
@arg.2 tool.action_argument_source role=$action.divide.divisor owner=$target anchor=$turn.input.span.4 codec=field
@layout.initial tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default header=$turn.input.span.1 header=$turn.input.span.3 argument=$arg.1 argument=$arg.2 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$arg.2 input=$turn.input.span.1 input=$turn.input.span.3 input=$action.divide.dividend input=$action.divide.divisor input=$object input=$target input=$turn.input.span.2 input=$turn.input.span.4 input=$edge
@layout.initial.result tool.action_layout_result query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act status=verified input_text="Divide 24 by 6." value=$layout.initial.value.0 value=$layout.initial.value.1 anchor=$layout.initial.anchor.0 anchor=$layout.initial.anchor.1 anchor=$layout.initial.anchor.2 anchor=$layout.initial.anchor.3
@layout.initial.value.0 tool.action_source_value query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.1 role=$action.divide.dividend owner=$object anchor=$turn.input.span.2 codec=field start=7 end=9 container_start=7 container_end=9 text="24"
@layout.initial.value.1 tool.action_source_value query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.2 role=$action.divide.divisor owner=$target anchor=$turn.input.span.4 codec=field start=13 end=14 container_start=13 container_end=14 text="6"
@layout.initial.anchor.0 tool.action_source_anchor turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Divide" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.1 owner_value="Divide"
@layout.initial.anchor.1 tool.action_source_anchor turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=10 last_start=10 end=12 text="by" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.3 owner_value="by"
@layout.initial.anchor.2 tool.action_source_anchor turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=7 last_start=7 end=9 text="24" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.2 owner_value="24"
@layout.initial.anchor.3 tool.action_source_anchor turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=13 last_start=13 end=14 text="6" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.4 owner_value="6"
@receipt.layout.initial exec.receipt scope=syntax_to_semantics operation=tool.verify_action_layout activation=layout.initial writes=layout.initial.result writes=layout.initial.value.0 writes=layout.initial.value.1 writes=layout.initial.anchor.0 writes=layout.initial.anchor.1 writes=layout.initial.anchor.2 writes=layout.initial.anchor.3
```

## Result

### Variant 1

```sop
@left.expr expr.parse_result status=parsed root=$left.node token=$left.token node=$left.node
@right.expr expr.parse_result status=parsed root=$right.node token=$right.token node=$right.node
@left.token expr.token kind=literal text="24" literal="24"
@right.token expr.token kind=literal text="6" literal="6"
@left.node expr.node kind=literal literal="24" token=$left.token
@right.node expr.node kind=literal literal="6" token=$right.token
```
