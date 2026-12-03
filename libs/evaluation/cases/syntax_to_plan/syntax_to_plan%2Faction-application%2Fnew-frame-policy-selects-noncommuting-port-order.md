---
id: "syntax_to_plan/action-application/new-frame-policy-selects-noncommuting-port-order"
stage: "syntax_to_plan"
family: "action-application"
origin: "eval/stages/action-application-cases.mjs#syntax_to_plan/action-application/new-frame-policy-selects-noncommuting-port-order"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@act syntax.clause form=imperative verb="Trim" complement=$object
@object syntax.nominal head="6"
@edge syntax.relation marker="away" from=$act to=$target
@target syntax.nominal head="24"
@turn.input turn.input text="Trim 6 away 24."
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Trim"
@turn.input.span.2 turn.lexical_span turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=6 text="6"
@turn.input.span.3 turn.lexical_span turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=7 last_start=7 end=11 text="away"
@turn.input.span.4 turn.lexical_span turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=12 last_start=12 end=14 text="24"
@test.operation.first sem.action_role_spec role=removed port=object codec=field
@test.operation.second sem.action_role_spec role=base port=marked codec=field marker="away" governor=action
@test.operation.ports sem.action_port_map family=arithmetic operation=subtract first=$test.operation.second second=$test.operation.first
@test.operation sem.action_frame verb="trim" object=$test.operation.first marked=$test.operation.second mapping=$test.operation.ports layout_policy=$action.layout.default
@arg.1 tool.action_argument_source role=$test.operation.first owner=$object anchor=$turn.input.span.2 codec=field
@arg.2 tool.action_argument_source role=$test.operation.second owner=$target anchor=$turn.input.span.4 codec=field
@layout.initial tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default header=$turn.input.span.1 header=$turn.input.span.3 argument=$arg.1 argument=$arg.2 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$arg.2 input=$turn.input.span.1 input=$turn.input.span.3 input=$test.operation.first input=$test.operation.second input=$object input=$target input=$turn.input.span.2 input=$turn.input.span.4 input=$edge
@layout.initial.result tool.action_layout_result query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act status=verified input_text="Trim 6 away 24." value=$layout.initial.value.0 value=$layout.initial.value.1 anchor=$layout.initial.anchor.0 anchor=$layout.initial.anchor.1 anchor=$layout.initial.anchor.2 anchor=$layout.initial.anchor.3
@layout.initial.value.0 tool.action_source_value query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.1 role=$test.operation.first owner=$object anchor=$turn.input.span.2 codec=field start=5 end=6 container_start=5 container_end=6 text="6"
@layout.initial.value.1 tool.action_source_value query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.2 role=$test.operation.second owner=$target anchor=$turn.input.span.4 codec=field start=12 end=14 container_start=12 container_end=14 text="24"
@layout.initial.anchor.0 tool.action_source_anchor turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Trim" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.1 owner_value="Trim"
@layout.initial.anchor.1 tool.action_source_anchor turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=7 last_start=7 end=11 text="away" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.3 owner_value="away"
@layout.initial.anchor.2 tool.action_source_anchor turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=6 text="6" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.2 owner_value="6"
@layout.initial.anchor.3 tool.action_source_anchor turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=12 last_start=12 end=14 text="24" query=$layout.initial layout=$layout.initial.result origin=$turn.input.span.4 owner_value="24"
@receipt.layout.initial exec.receipt scope=syntax_to_semantics operation=tool.verify_action_layout activation=layout.initial writes=layout.initial.result writes=layout.initial.value.0 writes=layout.initial.value.1 writes=layout.initial.anchor.0 writes=layout.initial.anchor.1 writes=layout.initial.anchor.2 writes=layout.initial.anchor.3
@layout.rechecked tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default header=$turn.input.span.1 header=$turn.input.span.3 argument=$arg.1 argument=$arg.2 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$arg.2 input=$turn.input.span.1 input=$turn.input.span.3 input=$test.operation.first input=$test.operation.second input=$object input=$target input=$turn.input.span.2 input=$turn.input.span.4 input=$edge
@layout.rechecked.result tool.action_layout_result query=$layout.rechecked turn=$turn.input policy=$action.layout.default action=$act status=verified input_text="Trim 6 away 24." value=$layout.rechecked.value.0 value=$layout.rechecked.value.1 anchor=$layout.rechecked.anchor.0 anchor=$layout.rechecked.anchor.1 anchor=$layout.rechecked.anchor.2 anchor=$layout.rechecked.anchor.3
@layout.rechecked.value.0 tool.action_source_value query=$layout.rechecked turn=$turn.input policy=$action.layout.default action=$act layout=$layout.rechecked.result argument=$arg.1 role=$test.operation.first owner=$object anchor=$turn.input.span.2 codec=field start=5 end=6 container_start=5 container_end=6 text="6"
@layout.rechecked.value.1 tool.action_source_value query=$layout.rechecked turn=$turn.input policy=$action.layout.default action=$act layout=$layout.rechecked.result argument=$arg.2 role=$test.operation.second owner=$target anchor=$turn.input.span.4 codec=field start=12 end=14 container_start=12 container_end=14 text="24"
@layout.rechecked.anchor.0 tool.action_source_anchor turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Trim" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.1 owner_value="Trim"
@layout.rechecked.anchor.1 tool.action_source_anchor turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=7 last_start=7 end=11 text="away" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.3 owner_value="away"
@layout.rechecked.anchor.2 tool.action_source_anchor turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=6 text="6" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.2 owner_value="6"
@layout.rechecked.anchor.3 tool.action_source_anchor turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=12 last_start=12 end=14 text="24" query=$layout.rechecked layout=$layout.rechecked.result origin=$turn.input.span.4 owner_value="24"
@receipt.layout.rechecked exec.receipt scope=expression_analysis operation=tool.verify_action_layout activation=layout.rechecked writes=layout.rechecked.result writes=layout.rechecked.value.0 writes=layout.rechecked.value.1 writes=layout.rechecked.anchor.0 writes=layout.rechecked.anchor.1 writes=layout.rechecked.anchor.2 writes=layout.rechecked.anchor.3
@verified ground.application_verified turn=$turn.input clause=$act frame=$test.operation mapping=$test.operation.ports query=$layout.initial layout=$layout.initial.result first=$layout.initial.value.1 second=$layout.initial.value.0 recheck=$layout.rechecked.result family=arithmetic operation=subtract input_text="Trim 6 away 24." object=$layout.initial.value.0 marked=$layout.initial.value.1 argument=$arg.1 argument=$arg.2 header=$turn.input.span.1 header=$turn.input.span.3 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$arg.2 input=$turn.input.span.1 input=$turn.input.span.3 input=$test.operation.first input=$test.operation.second input=$object input=$target input=$turn.input.span.2 input=$turn.input.span.4 input=$edge
@value.proof.1 ground.application_value_proof origin=$layout.initial.value.0 query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.1 role=$test.operation.first owner=$object anchor=$turn.input.span.2 codec=field start=5 end=6 container_start=5 container_end=6 text="6"
@value.proof.2 ground.application_value_proof origin=$layout.initial.value.1 query=$layout.initial turn=$turn.input policy=$action.layout.default action=$act layout=$layout.initial.result argument=$arg.2 role=$test.operation.second owner=$target anchor=$turn.input.span.4 codec=field start=12 end=14 container_start=12 container_end=14 text="24"
@anchor.proof.1 ground.application_anchor_proof turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Trim" origin=$turn.input.span.1 query=$layout.initial layout=$layout.initial.result owner_value="Trim"
@anchor.proof.2 ground.application_anchor_proof turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=6 text="6" origin=$turn.input.span.2 query=$layout.initial layout=$layout.initial.result owner_value="6"
@anchor.proof.3 ground.application_anchor_proof turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=7 last_start=7 end=11 text="away" origin=$turn.input.span.3 query=$layout.initial layout=$layout.initial.result owner_value="away"
@anchor.proof.4 ground.application_anchor_proof turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=12 last_start=12 end=14 text="24" origin=$turn.input.span.4 query=$layout.initial layout=$layout.initial.result owner_value="24"
@expr.0 ground.expression source=$act input=$expression.english presentation=plain application_value=$layout.initial.value.0 turn=$turn.input start=5 end=6 text="6"
@parse.0 tool.parse_expression_ir grammar=$expression.english turn=$turn.input start=5 end=6 text="6" input=$turn.input input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve
@parse.0.token.0 expr.token turn=$turn.input query=$parse.0 index=0 start=5 end=6 text="6" kind=literal gap="" literal="6"
@parse.0.node.0 expr.node turn=$turn.input query=$parse.0 kind=literal token=$parse.0.token.0 start=5 end=6 literal="6"
@parse.0.result expr.parse_result turn=$turn.input query=$parse.0 grammar=$expression.english status=parsed root=$parse.0.node.0 token=$parse.0.token.0 node=$parse.0.node.0
@proof.parse.0.token.0 ground.expression_token_proof turn=$turn.input query=$parse.0 index=0 start=5 end=6 text="6" kind=literal gap="" literal="6" result=$parse.0.result origin=$parse.0.token.0
@proof.parse.0.node.0 ground.expression_node_proof turn=$turn.input query=$parse.0 kind=literal token=$parse.0.token.0 start=5 end=6 literal="6" result=$parse.0.result origin=$parse.0.node.0
@receipt.parse.0 exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=parse.0 writes=parse.0.token.0 writes=parse.0.node.0 writes=parse.0.result
@expr.seal.0 ground.expression_verified request=$expr.0 result=$parse.0.result query=$parse.0 root=$parse.0.node.0 source=$act grammar=$expression.english turn=$turn.input start=5 end=6 text="6" node=$parse.0.node.0 token=$parse.0.token.0
@expr.1 ground.expression source=$act input=$expression.english presentation=plain application_value=$layout.initial.value.1 turn=$turn.input start=12 end=14 text="24"
@parse.1 tool.parse_expression_ir grammar=$expression.english turn=$turn.input start=12 end=14 text="24" input=$turn.input input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve
@parse.1.token.0 expr.token turn=$turn.input query=$parse.1 index=0 start=12 end=14 text="24" kind=literal gap="" literal="24"
@parse.1.node.0 expr.node turn=$turn.input query=$parse.1 kind=literal token=$parse.1.token.0 start=12 end=14 literal="24"
@parse.1.result expr.parse_result turn=$turn.input query=$parse.1 grammar=$expression.english status=parsed root=$parse.1.node.0 token=$parse.1.token.0 node=$parse.1.node.0
@proof.parse.1.token.0 ground.expression_token_proof turn=$turn.input query=$parse.1 index=0 start=12 end=14 text="24" kind=literal gap="" literal="24" result=$parse.1.result origin=$parse.1.token.0
@proof.parse.1.node.0 ground.expression_node_proof turn=$turn.input query=$parse.1 kind=literal token=$parse.1.token.0 start=12 end=14 literal="24" result=$parse.1.result origin=$parse.1.node.0
@receipt.parse.1 exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=parse.1 writes=parse.1.token.0 writes=parse.1.node.0 writes=parse.1.result
@expr.seal.1 ground.expression_verified request=$expr.1 result=$parse.1.result query=$parse.1 root=$parse.1.node.0 source=$act grammar=$expression.english turn=$turn.input start=12 end=14 text="24" node=$parse.1.node.0 token=$parse.1.token.0
```

## Result

### Variant 1

```sop
@first plan.arithmetic_node op=literal literal="24"
@second plan.arithmetic_node op=literal literal="6"
@root plan.arithmetic_node op=subtract left=$first right=$second
@goal plan.arithmetic_goal root=$root presentation=plain
```
