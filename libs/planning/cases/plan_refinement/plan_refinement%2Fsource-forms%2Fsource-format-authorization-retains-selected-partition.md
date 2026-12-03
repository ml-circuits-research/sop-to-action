---
id: "plan_refinement/source-forms/source-format-authorization-retains-selected-partition"
stage: "plan_refinement"
family: "source-forms"
origin: "eval/stages/source-form-cases.mjs#plan_refinement/source-forms/source-format-authorization-retains-selected-partition"
inputOrder: ["turn.input","formatted_original","formatted_original.result","formatted_original.region.0","formatted_original.item.0","formatted_original.item.1","formatted_original.item.2","formatted_original.item.3","formatted_original.item.4","formatted_original.item.5","formatted_original.item.6","formatted_original.item.7","receipt.formatted_original","formatted_fresh","formatted_fresh.result","formatted_fresh.region.0","formatted_fresh.item.0","formatted_fresh.item.1","formatted_fresh.item.2","formatted_fresh.item.3","formatted_fresh.item.4","formatted_fresh.item.5","formatted_fresh.item.6","formatted_fresh.item.7","receipt.formatted_fresh","obligation","application","seal","seal.formatted_original.region.0","seal.formatted_original.item.0","seal.formatted_original.item.1","seal.formatted_original.item.2","seal.formatted_original.item.3","seal.formatted_original.item.4","seal.formatted_original.item.5","seal.formatted_original.item.6","seal.formatted_original.item.7","source.delimiters.default","action.subtract.subtrahend","action.subtract.minuend","action.subtract.ports","action.subtract","action.divide.dividend","action.divide.divisor","action.divide.ports","action.divide","action.count.needle","action.count.haystack","action.count.ports","action.count","action.repeat.payload","action.repeat.ports","action.repeat","action.reverse.payload","action.reverse.ports","action.reverse","literal.field.clause.verb","literal.field.clause.auxiliary","literal.field.clause.negation","literal.field.clause.modifier","literal.field.clause.discourse","literal.field.nominal.head","literal.field.nominal.dependent","literal.field.relation.marker","literal.field.relation.negation","literal.field.coordination.conjunction","literal.budget.standard","action.layout.default","source.slot.command","source.slot.polite","source.slot.colon","source.slot.object","source.slot.marked","source.slot.relation","source.slot.wrapper","source.slot.wrapper_relation","source.slot.terminal","source.form.unary","source.form.binary","source.form.wrapped_binary","answer.policy","answer.verbs","answer.markers","answer.one","answer.only","answer.definite","answer.kind.number","answer.kind.word","answer.kind.sentence","answer.kind.result","answer.kind.phrase","source.reply.standard","source.reply.verb","source.reply.marker","source.reply.quantity","source.reply.only","source.reply.definite","source.reply.head","source.reply.descriptor","source.reply.terminal","source.reply.exact","source.reply.leading_only","source.reply.trailing_only","scope","goal"]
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
@answer.policy sem.answer_policy verbs=$answer.verbs markers=$answer.markers quantity=$answer.one only=$answer.only definite=$answer.definite
@answer.verbs graph.value_class member="answer" member="reply" member="respond"
@answer.markers graph.value_class member="with" member="in"
@answer.one graph.value_class member="one" member="1"
@answer.only graph.value_class member="only" member="just"
@answer.definite graph.value_class member="the"
@source.reply.standard sem.source_answer_policy answer=$answer.policy separator="." separator=";" separator="," separator="and"
```

## Request

```sop
@turn.input turn.input text="Repeat “clover”. Answer in one word."
@formatted_original tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@formatted_original.result source.scan_result query=$formatted_original turn=$turn.input policy=$source.delimiters.default input_text="Repeat “clover”. Answer in one word." status=verified trailing_gap="" region=$formatted_original.region.0 item=$formatted_original.item.0 item=$formatted_original.item.1 item=$formatted_original.item.2 item=$formatted_original.item.3 item=$formatted_original.item.4 item=$formatted_original.item.5 item=$formatted_original.item.6 item=$formatted_original.item.7
@formatted_original.region.0 source.literal_region query=$formatted_original turn=$turn.input policy=$source.delimiters.default result=$formatted_original.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover"
@formatted_original.item.0 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=0 kind=word start=0 end=6 text="Repeat" gap=""
@formatted_original.item.1 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=1 kind=literal start=7 end=15 gap=" " region=$formatted_original.region.0
@formatted_original.item.2 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=2 kind=punct start=15 end=16 text="." gap=""
@formatted_original.item.3 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=3 kind=word start=17 end=23 text="Answer" gap=" "
@formatted_original.item.4 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=4 kind=word start=24 end=26 text="in" gap=" "
@formatted_original.item.5 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=5 kind=word start=27 end=30 text="one" gap=" "
@formatted_original.item.6 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=6 kind=word start=31 end=35 text="word" gap=" "
@formatted_original.item.7 source.item query=$formatted_original turn=$turn.input result=$formatted_original.result index=7 kind=punct start=35 end=36 text="." gap=""
@receipt.formatted_original exec.receipt activation=formatted_original scope=source_analysis operation=tool.scan_source writes=formatted_original.result writes=formatted_original.region.0 writes=formatted_original.item.0 writes=formatted_original.item.1 writes=formatted_original.item.2 writes=formatted_original.item.3 writes=formatted_original.item.4 writes=formatted_original.item.5 writes=formatted_original.item.6 writes=formatted_original.item.7
@formatted_fresh tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@formatted_fresh.result source.scan_result query=$formatted_fresh turn=$turn.input policy=$source.delimiters.default input_text="Repeat “clover”. Answer in one word." status=verified trailing_gap="" region=$formatted_fresh.region.0 item=$formatted_fresh.item.0 item=$formatted_fresh.item.1 item=$formatted_fresh.item.2 item=$formatted_fresh.item.3 item=$formatted_fresh.item.4 item=$formatted_fresh.item.5 item=$formatted_fresh.item.6 item=$formatted_fresh.item.7
@formatted_fresh.region.0 source.literal_region query=$formatted_fresh turn=$turn.input policy=$source.delimiters.default result=$formatted_fresh.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover"
@formatted_fresh.item.0 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=0 kind=word start=0 end=6 text="Repeat" gap=""
@formatted_fresh.item.1 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=1 kind=literal start=7 end=15 gap=" " region=$formatted_fresh.region.0
@formatted_fresh.item.2 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=2 kind=punct start=15 end=16 text="." gap=""
@formatted_fresh.item.3 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=3 kind=word start=17 end=23 text="Answer" gap=" "
@formatted_fresh.item.4 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=4 kind=word start=24 end=26 text="in" gap=" "
@formatted_fresh.item.5 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=5 kind=word start=27 end=30 text="one" gap=" "
@formatted_fresh.item.6 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=6 kind=word start=31 end=35 text="word" gap=" "
@formatted_fresh.item.7 source.item query=$formatted_fresh turn=$turn.input result=$formatted_fresh.result index=7 kind=punct start=35 end=36 text="." gap=""
@receipt.formatted_fresh exec.receipt activation=formatted_fresh scope=expression_analysis operation=tool.scan_source writes=formatted_fresh.result writes=formatted_fresh.region.0 writes=formatted_fresh.item.0 writes=formatted_fresh.item.1 writes=formatted_fresh.item.2 writes=formatted_fresh.item.3 writes=formatted_fresh.item.4 writes=formatted_fresh.item.5 writes=formatted_fresh.item.6 writes=formatted_fresh.item.7
@obligation sem.source_answer_obligation turn=$turn.input result=$formatted_original.result policy=$source.reply.standard kind=$answer.kind.word content_last=$formatted_original.item.1 separator=$formatted_original.item.2 item=$formatted_original.item.3 item=$formatted_original.item.4 item=$formatted_original.item.5 item=$formatted_original.item.6 item=$formatted_original.item.7
@application sem.source_application turn=$turn.input result=$formatted_original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$formatted_original.region.0 obligation=$obligation
@seal ground.source_tape_seal turn=$turn.input result=$formatted_original.result recheck=$formatted_fresh.result query=$formatted_original input=$turn.input input=$source.delimiters.default policy=$source.delimiters.default input_text="Repeat “clover”. Answer in one word." trailing_gap="" region=$formatted_original.region.0 item=$formatted_original.item.0 item=$formatted_original.item.1 item=$formatted_original.item.2 item=$formatted_original.item.3 item=$formatted_original.item.4 item=$formatted_original.item.5 item=$formatted_original.item.6 item=$formatted_original.item.7
@seal.formatted_original.region.0 ground.source_region_seal query=$formatted_original turn=$turn.input policy=$source.delimiters.default result=$formatted_original.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover" origin=$formatted_original.region.0
@seal.formatted_original.item.0 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=0 kind=word start=0 end=6 text="Repeat" gap="" origin=$formatted_original.item.0
@seal.formatted_original.item.1 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=1 kind=literal start=7 end=15 gap=" " region=$formatted_original.region.0 origin=$formatted_original.item.1
@seal.formatted_original.item.2 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=2 kind=punct start=15 end=16 text="." gap="" origin=$formatted_original.item.2
@seal.formatted_original.item.3 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=3 kind=word start=17 end=23 text="Answer" gap=" " origin=$formatted_original.item.3
@seal.formatted_original.item.4 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=4 kind=word start=24 end=26 text="in" gap=" " origin=$formatted_original.item.4
@seal.formatted_original.item.5 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=5 kind=word start=27 end=30 text="one" gap=" " origin=$formatted_original.item.5
@seal.formatted_original.item.6 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=6 kind=word start=31 end=35 text="word" gap=" " origin=$formatted_original.item.6
@seal.formatted_original.item.7 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=7 kind=punct start=35 end=36 text="." gap="" origin=$formatted_original.item.7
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
@answer.kind.number sem.answer_kind head="number" mode=exact unit=number marker="with"
@answer.kind.word sem.answer_kind head="word" mode=exact unit=word marker="with" marker="in"
@answer.kind.sentence sem.answer_kind head="sentence" mode=exact unit=sentence marker="in" marker="with"
@answer.kind.result sem.answer_kind head="result" head="answer" mode=only marker="with"
@answer.kind.phrase sem.answer_kind head="phrase" mode=only marker="with" descriptor="transformed"
@source.reply.verb sem.source_answer_slot domain=policy key=verbs
@source.reply.marker sem.source_answer_slot domain=marker
@source.reply.quantity sem.source_answer_slot domain=policy key=quantity
@source.reply.only sem.source_answer_slot domain=policy key=only
@source.reply.definite sem.source_answer_slot domain=policy key=definite
@source.reply.head sem.source_answer_slot domain=kind key=head
@source.reply.descriptor sem.source_answer_slot domain=kind key=descriptor kind_optional=true
@source.reply.terminal sem.source_answer_slot domain=terminal terminal=$source.slot.terminal
@source.reply.exact sem.source_answer_form mode=exact slot=$source.reply.verb slot=$source.reply.marker slot=$source.reply.quantity slot=$source.reply.descriptor slot=$source.reply.head slot=$source.reply.terminal
@source.reply.leading_only sem.source_answer_form slot=$source.reply.verb slot=$source.reply.marker slot=$source.reply.only slot=$source.reply.definite slot=$source.reply.descriptor slot=$source.reply.head slot=$source.reply.terminal
@source.reply.trailing_only sem.source_answer_form slot=$source.reply.verb slot=$source.reply.marker slot=$source.reply.definite slot=$source.reply.descriptor slot=$source.reply.head slot=$source.reply.only slot=$source.reply.terminal
@scope ground.source_answer_scope turn=$turn.input result=$formatted_original.result application=$application obligation=$obligation kind=$answer.kind.word seal=$seal content_last=$formatted_original.item.1 separator=$formatted_original.item.2 item=$formatted_original.item.3 item=$formatted_original.item.4 item=$formatted_original.item.5 item=$formatted_original.item.6 item=$formatted_original.item.7
@goal plan.text_goal source=$turn.input source_application=$application source_seal=$seal source_first=$formatted_original.region.0 mode=repeat text="clover" source_scope=$scope
```

## Result

### Variant 1

```sop
@step plan.text_step goal=$goal mode=repeat text="clover"
```
