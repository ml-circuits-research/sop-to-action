---
id: "plan_refinement/source-forms/source-goal-retains-exact-payload"
stage: "plan_refinement"
family: "source-forms"
origin: "eval/stages/source-form-cases.mjs#plan_refinement/source-forms/source-goal-retains-exact-payload"
inputOrder: ["turn.input","original","original.result","original.region.0","original.item.0","original.item.1","original.item.2","receipt.original","fresh","fresh.result","fresh.region.0","fresh.item.0","fresh.item.1","fresh.item.2","receipt.fresh","application","seal","seal.original.region.0","seal.original.item.0","seal.original.item.1","seal.original.item.2","source.delimiters.default","action.subtract.subtrahend","action.subtract.minuend","action.subtract.ports","action.subtract","action.divide.dividend","action.divide.divisor","action.divide.ports","action.divide","action.count.needle","action.count.haystack","action.count.ports","action.count","action.repeat.payload","action.repeat.ports","action.repeat","action.reverse.payload","action.reverse.ports","action.reverse","literal.field.clause.verb","literal.field.clause.auxiliary","literal.field.clause.negation","literal.field.clause.modifier","literal.field.clause.discourse","literal.field.nominal.head","literal.field.nominal.dependent","literal.field.relation.marker","literal.field.relation.negation","literal.field.coordination.conjunction","literal.budget.standard","action.layout.default","source.slot.command","source.slot.polite","source.slot.colon","source.slot.object","source.slot.marked","source.slot.relation","source.slot.wrapper","source.slot.wrapper_relation","source.slot.terminal","source.form.unary","source.form.binary","source.form.wrapped_binary","goal"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@source.delimiters.default source.delimiter_policy open="\"" open="“" close="\"" close="”" reject="'" reject="‘" reject="’" reject="«" reject="»" reject="‹" reject="›" reject="`" reject="‚" reject="‛" reject="„" reject="‟" reject="⹂" reject="「" reject="」" reject="『" reject="』" reject="〝" reject="〞" reject="〟" reject="﹁" reject="﹂" reject="﹃" reject="﹄" reject="＂" reject="＇" reject="｢" reject="｣" in_word="'" in_word="’" escape="\\" max_depth=8 whitespace=ecmascript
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
@turn.input turn.input text="Repeat “clover”."
@original tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@original.result source.scan_result query=$original turn=$turn.input policy=$source.delimiters.default input_text="Repeat “clover”." status=verified trailing_gap="" region=$original.region.0 item=$original.item.0 item=$original.item.1 item=$original.item.2
@original.region.0 source.literal_region query=$original turn=$turn.input policy=$source.delimiters.default result=$original.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover"
@original.item.0 source.item query=$original turn=$turn.input result=$original.result index=0 kind=word start=0 end=6 text="Repeat" gap=""
@original.item.1 source.item query=$original turn=$turn.input result=$original.result index=1 kind=literal start=7 end=15 gap=" " region=$original.region.0
@original.item.2 source.item query=$original turn=$turn.input result=$original.result index=2 kind=punct start=15 end=16 text="." gap=""
@receipt.original exec.receipt activation=original scope=source_analysis operation=tool.scan_source writes=original.result writes=original.region.0 writes=original.item.0 writes=original.item.1 writes=original.item.2
@fresh tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@fresh.result source.scan_result query=$fresh turn=$turn.input policy=$source.delimiters.default input_text="Repeat “clover”." status=verified trailing_gap="" region=$fresh.region.0 item=$fresh.item.0 item=$fresh.item.1 item=$fresh.item.2
@fresh.region.0 source.literal_region query=$fresh turn=$turn.input policy=$source.delimiters.default result=$fresh.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover"
@fresh.item.0 source.item query=$fresh turn=$turn.input result=$fresh.result index=0 kind=word start=0 end=6 text="Repeat" gap=""
@fresh.item.1 source.item query=$fresh turn=$turn.input result=$fresh.result index=1 kind=literal start=7 end=15 gap=" " region=$fresh.region.0
@fresh.item.2 source.item query=$fresh turn=$turn.input result=$fresh.result index=2 kind=punct start=15 end=16 text="." gap=""
@receipt.fresh exec.receipt activation=fresh scope=expression_analysis operation=tool.scan_source writes=fresh.result writes=fresh.region.0 writes=fresh.item.0 writes=fresh.item.1 writes=fresh.item.2
@application sem.source_application turn=$turn.input result=$original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$original.region.0
@seal ground.source_tape_seal turn=$turn.input result=$original.result recheck=$fresh.result query=$original input=$turn.input input=$source.delimiters.default policy=$source.delimiters.default input_text="Repeat “clover”." trailing_gap="" region=$original.region.0 item=$original.item.0 item=$original.item.1 item=$original.item.2
@seal.original.region.0 ground.source_region_seal query=$original turn=$turn.input policy=$source.delimiters.default result=$original.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover" origin=$original.region.0
@seal.original.item.0 ground.source_item_seal query=$original turn=$turn.input result=$original.result index=0 kind=word start=0 end=6 text="Repeat" gap="" origin=$original.item.0
@seal.original.item.1 ground.source_item_seal query=$original turn=$turn.input result=$original.result index=1 kind=literal start=7 end=15 gap=" " region=$original.region.0 origin=$original.item.1
@seal.original.item.2 ground.source_item_seal query=$original turn=$turn.input result=$original.result index=2 kind=punct start=15 end=16 text="." gap="" origin=$original.item.2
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
@source.slot.command sem.source_slot kind=verb
@source.slot.polite sem.source_slot kind=word word="please" optional=true
@source.slot.colon sem.source_slot kind=word word=":" optional=true
@source.slot.object sem.source_slot kind=object
@source.slot.marked sem.source_slot kind=marked
@source.slot.relation sem.source_slot kind=relation
@source.slot.wrapper sem.source_slot kind=wrapper
@source.slot.wrapper_relation sem.source_slot kind=wrapper_relation
@source.slot.terminal sem.source_slot kind=word word="." word="!" word="?" optional=true
@source.form.unary sem.source_form frame=$action.repeat frame=$action.reverse slot=$source.slot.polite slot=$source.slot.command slot=$source.slot.colon slot=$source.slot.object slot=$source.slot.terminal
@source.form.binary sem.source_form frame=$action.count slot=$source.slot.polite slot=$source.slot.command slot=$source.slot.object slot=$source.slot.relation slot=$source.slot.marked slot=$source.slot.terminal
@source.form.wrapped_binary sem.source_form frame=$action.count slot=$source.slot.polite slot=$source.slot.command slot=$source.slot.wrapper slot=$source.slot.wrapper_relation slot=$source.slot.object slot=$source.slot.relation slot=$source.slot.marked slot=$source.slot.terminal
@goal plan.text_goal source=$turn.input source_application=$application source_seal=$seal source_first=$original.region.0 mode=repeat text="clover"
```

## Result

### Variant 1

```sop
@step plan.text_step goal=$goal mode=repeat text="clover"
```
