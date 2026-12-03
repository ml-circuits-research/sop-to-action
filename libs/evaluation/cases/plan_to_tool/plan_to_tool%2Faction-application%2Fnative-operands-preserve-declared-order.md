---
id: "plan_to_tool/action-application/native-operands-preserve-declared-order"
stage: "plan_to_tool"
family: "action-application"
origin: "eval/stages/action-application-cases.mjs#plan_to_tool/action-application/native-operands-preserve-declared-order"
inputOrder: ["act","object","edge","target","turn.input","turn.input.span.1","turn.input.span.2","turn.input.span.3","turn.input.span.4","test.operation.first","test.operation.second","test.operation.ports","test.operation","arg.1","arg.2","layout.initial","layout.initial.result","layout.initial.value.0","layout.initial.value.1","layout.initial.anchor.0","layout.initial.anchor.1","layout.initial.anchor.2","layout.initial.anchor.3","receipt.layout.initial","layout.rechecked","layout.rechecked.result","layout.rechecked.value.0","layout.rechecked.value.1","layout.rechecked.anchor.0","layout.rechecked.anchor.1","layout.rechecked.anchor.2","layout.rechecked.anchor.3","receipt.layout.rechecked","verified","value.proof.1","value.proof.2","anchor.proof.1","anchor.proof.2","anchor.proof.3","anchor.proof.4","expr.0","parse.0","parse.0.token.0","parse.0.node.0","parse.0.result","proof.parse.0.token.0","proof.parse.0.node.0","receipt.parse.0","expr.seal.0","expr.1","parse.1","parse.1.token.0","parse.1.node.0","parse.1.result","proof.parse.1.token.0","proof.parse.1.node.0","receipt.parse.1","expr.seal.1","action.subtract.subtrahend","action.subtract.minuend","action.subtract.ports","action.subtract","action.divide.dividend","action.divide.divisor","action.divide.ports","action.divide","action.count.needle","action.count.haystack","action.count.ports","action.count","action.repeat.payload","action.repeat.ports","action.repeat","action.reverse.payload","action.reverse.ports","action.reverse","literal.field.clause.verb","literal.field.clause.auxiliary","literal.field.clause.negation","literal.field.clause.modifier","literal.field.clause.discourse","literal.field.nominal.head","literal.field.nominal.dependent","literal.field.relation.marker","literal.field.relation.negation","literal.field.coordination.conjunction","literal.budget.standard","action.layout.default","expression.english","expr.operator.plus","expr.operator.minus","expr.operator.times","expr.operator.divide","expr.operator.pct","expr.operator.positive","expr.operator.negative","expr.lexeme.plus","expr.lexeme.minus","expr.lexeme.uminus","expr.lexeme.times","expr.lexeme.divide","expr.lexeme.utimes","expr.lexeme.udivide","expr.lexeme.plus_word","expr.lexeme.minus_word","expr.lexeme.times_word","expr.lexeme.multiply_by","expr.lexeme.divide_by","expr.lexeme.percent_of","expr.lexeme.pct_of","expr.lexeme.zero","expr.lexeme.one","expr.lexeme.two","expr.lexeme.three","expr.lexeme.four","expr.lexeme.five","expr.lexeme.six","expr.lexeme.seven","expr.lexeme.eight","expr.lexeme.nine","expr.lexeme.ten","expr.lexeme.eleven","expr.lexeme.twelve","authority","first","second","root","goal","step"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@literal.field.clause.verb sem.literal_field_policy syntax=clause key=verb
@literal.field.clause.auxiliary sem.literal_field_policy syntax=clause key=auxiliary
@literal.field.clause.negation sem.literal_field_policy syntax=clause key=negation
@literal.field.clause.modifier sem.literal_field_policy syntax=clause key=modifier
@literal.field.clause.discourse sem.literal_field_policy syntax=clause key=discourse
@literal.field.nominal.head sem.literal_field_policy syntax=nominal key=head
@literal.field.nominal.dependent sem.literal_field_policy syntax=nominal key=dependent
@literal.field.relation.marker sem.literal_field_policy syntax=relation key=marker
@literal.field.relation.negation sem.literal_field_policy syntax=relation key=negation
@literal.field.coordination.conjunction sem.literal_field_policy syntax=coordination key=conjunction
@action.layout.default tool.action_layout_policy open="\"" open="“" close="\"" close="”" gap="," gap=":" terminal="." terminal="?" terminal="!"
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
@action.subtract.subtrahend sem.action_role_spec role=subtrahend port=object codec=field
@action.subtract.minuend sem.action_role_spec role=minuend port=marked codec=field marker="from" governor=action governor=object ambiguous=true
@action.subtract.ports sem.action_port_map family=arithmetic operation=subtract first=$action.subtract.minuend second=$action.subtract.subtrahend
@action.subtract sem.action_frame verb="subtract" object=$action.subtract.subtrahend marked=$action.subtract.minuend mapping=$action.subtract.ports layout_policy=$action.layout.default
@action.divide.dividend sem.action_role_spec role=dividend port=object codec=field
@action.divide.divisor sem.action_role_spec role=divisor port=marked codec=field marker="by" governor=action governor=object
@action.divide.ports sem.action_port_map family=arithmetic operation=divide first=$action.divide.dividend second=$action.divide.divisor
@action.divide sem.action_frame verb="divide" object=$action.divide.dividend marked=$action.divide.divisor mapping=$action.divide.ports layout_policy=$action.layout.default
@action.count.needle sem.action_role_spec role=needle port=object codec=quoted wrapper="occurrences" wrapper_marker="of"
@action.count.haystack sem.action_role_spec role=haystack port=marked codec=quoted marker="in" governor=action governor=object governor=wrapper ambiguous=true
@action.count.ports sem.action_port_map family=text operation=count first=$action.count.haystack second=$action.count.needle
@action.count sem.action_frame verb="count" object=$action.count.needle marked=$action.count.haystack mapping=$action.count.ports layout_policy=$action.layout.default
@action.repeat.payload sem.action_role_spec role=payload port=object codec=quoted
@action.repeat.ports sem.action_port_map family=text operation=repeat first=$action.repeat.payload
@action.repeat sem.action_frame verb="repeat" object=$action.repeat.payload mapping=$action.repeat.ports layout_policy=$action.layout.default
@action.reverse.payload sem.action_role_spec role=payload port=object codec=quoted
@action.reverse.ports sem.action_port_map family=text operation=reverse first=$action.reverse.payload
@action.reverse sem.action_frame verb="reverse" object=$action.reverse.payload mapping=$action.reverse.ports layout_policy=$action.layout.default
@literal.budget.standard sem.literal_budget anchor_bound=65 node_bound=257 child_bound=513
@expression.english expr.grammar open="(" close=")" separator="," operator=$expr.operator.plus operator=$expr.operator.minus operator=$expr.operator.times operator=$expr.operator.divide operator=$expr.operator.pct operator=$expr.operator.positive operator=$expr.operator.negative lexeme=$expr.lexeme.plus lexeme=$expr.lexeme.minus lexeme=$expr.lexeme.uminus lexeme=$expr.lexeme.times lexeme=$expr.lexeme.divide lexeme=$expr.lexeme.utimes lexeme=$expr.lexeme.udivide lexeme=$expr.lexeme.plus_word lexeme=$expr.lexeme.minus_word lexeme=$expr.lexeme.times_word lexeme=$expr.lexeme.multiply_by lexeme=$expr.lexeme.divide_by lexeme=$expr.lexeme.percent_of lexeme=$expr.lexeme.pct_of lexeme=$expr.lexeme.zero lexeme=$expr.lexeme.one lexeme=$expr.lexeme.two lexeme=$expr.lexeme.three lexeme=$expr.lexeme.four lexeme=$expr.lexeme.five lexeme=$expr.lexeme.six lexeme=$expr.lexeme.seven lexeme=$expr.lexeme.eight lexeme=$expr.lexeme.nine lexeme=$expr.lexeme.ten lexeme=$expr.lexeme.eleven lexeme=$expr.lexeme.twelve
@expr.operator.plus expr.operator fixity=infix right_bp=2 left_bp=1 allow_separator=true
@expr.operator.minus expr.operator fixity=infix right_bp=2 left_bp=1 allow_separator=true
@expr.operator.times expr.operator fixity=infix right_bp=3 left_bp=2 allow_separator=true
@expr.operator.divide expr.operator fixity=infix right_bp=3 left_bp=2 allow_separator=true
@expr.operator.pct expr.operator fixity=infix right_bp=3 left_bp=2
@expr.operator.positive expr.operator fixity=prefix right_bp=3
@expr.operator.negative expr.operator fixity=prefix right_bp=3
@expr.lexeme.plus expr.lexeme surface="+" operator=$expr.operator.plus operator=$expr.operator.positive
@expr.lexeme.minus expr.lexeme surface="-" operator=$expr.operator.minus operator=$expr.operator.negative
@expr.lexeme.uminus expr.lexeme surface="−" operator=$expr.operator.minus operator=$expr.operator.negative
@expr.lexeme.times expr.lexeme surface="*" operator=$expr.operator.times
@expr.lexeme.divide expr.lexeme surface="/" operator=$expr.operator.divide
@expr.lexeme.utimes expr.lexeme surface="×" operator=$expr.operator.times
@expr.lexeme.udivide expr.lexeme surface="÷" operator=$expr.operator.divide
@expr.lexeme.plus_word expr.lexeme surface="plus" operator=$expr.operator.plus operator=$expr.operator.positive
@expr.lexeme.minus_word expr.lexeme surface="minus" operator=$expr.operator.minus operator=$expr.operator.negative
@expr.lexeme.times_word expr.lexeme surface="times" operator=$expr.operator.times
@expr.lexeme.multiply_by expr.lexeme surface="multiplied by" operator=$expr.operator.times
@expr.lexeme.divide_by expr.lexeme surface="divided by" operator=$expr.operator.divide
@expr.lexeme.percent_of expr.lexeme surface="percent of" operator=$expr.operator.pct
@expr.lexeme.pct_of expr.lexeme surface="% of" operator=$expr.operator.pct
@expr.lexeme.zero expr.lexeme surface="zero" literal="0"
@expr.lexeme.one expr.lexeme surface="one" literal="1"
@expr.lexeme.two expr.lexeme surface="two" literal="2"
@expr.lexeme.three expr.lexeme surface="three" literal="3"
@expr.lexeme.four expr.lexeme surface="four" literal="4"
@expr.lexeme.five expr.lexeme surface="five" literal="5"
@expr.lexeme.six expr.lexeme surface="six" literal="6"
@expr.lexeme.seven expr.lexeme surface="seven" literal="7"
@expr.lexeme.eight expr.lexeme surface="eight" literal="8"
@expr.lexeme.nine expr.lexeme surface="nine" literal="9"
@expr.lexeme.ten expr.lexeme surface="ten" literal="10"
@expr.lexeme.eleven expr.lexeme surface="eleven" literal="11"
@expr.lexeme.twelve expr.lexeme surface="twelve" literal="12"
@authority ground.application_authority turn=$turn.input clause=$act frame=$test.operation mapping=$test.operation.ports query=$layout.initial layout=$layout.initial.result first=$layout.initial.value.1 second=$layout.initial.value.0
@first plan.arithmetic_node op=literal literal="24"
@second plan.arithmetic_node op=literal literal="6"
@root plan.arithmetic_node op=subtract left=$first right=$second
@goal plan.arithmetic_goal root=$root presentation=plain source=$authority
@step plan.arithmetic_step goal=$goal root=$root presentation=plain
```

## Result

### Variant 1

```sop
@value.1 tool.arithmetic_value status=pending
@value.2 tool.arithmetic_value status=pending
@value.root tool.arithmetic_value status=pending root=true
@call.1 tool.arithmetic op=literal literal="24" output=$value.1
@call.2 tool.arithmetic op=literal literal="6" output=$value.2
@call.root tool.arithmetic op=subtract input=$value.1 input=$value.2 output=$value.root root=true
```
