---
id: "expression_validation/source-forms/formatted-source-tape-rechecks-both-fragments"
stage: "expression_validation"
family: "source-forms"
origin: "eval/stages/source-form-cases.mjs#expression_validation/source-forms/formatted-source-tape-rechecks-both-fragments"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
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
@answer.policy sem.answer_policy verbs=$answer.verbs markers=$answer.markers quantity=$answer.one only=$answer.only definite=$answer.definite
@answer.verbs graph.value_class member="answer" member="reply" member="respond"
@answer.markers graph.value_class member="with" member="in"
@answer.one graph.value_class member="one" member="1"
@answer.only graph.value_class member="only" member="just"
@answer.definite graph.value_class member="the"
@answer.kind.number sem.answer_kind head="number" mode=exact unit=number marker="with"
@answer.kind.word sem.answer_kind head="word" mode=exact unit=word marker="with" marker="in"
@answer.kind.sentence sem.answer_kind head="sentence" mode=exact unit=sentence marker="in" marker="with"
@answer.kind.result sem.answer_kind head="result" head="answer" mode=only marker="with"
@answer.kind.phrase sem.answer_kind head="phrase" mode=only marker="with" descriptor="transformed"

@source.reply.standard sem.source_answer_policy answer=$answer.policy separator="." separator=";" separator="," separator="and"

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
```

## Result

### Variant 1

```sop
@seal ground.source_tape_seal turn=$turn.input result=$formatted_original.result recheck=$formatted_fresh.result query=$formatted_original input=$turn.input input=$source.delimiters.default policy=$source.delimiters.default input_text="Repeat “clover”. Answer in one word." trailing_gap="" item=$formatted_original.item.0 item=$formatted_original.item.1 item=$formatted_original.item.2 item=$formatted_original.item.3 item=$formatted_original.item.4 item=$formatted_original.item.5 item=$formatted_original.item.6 item=$formatted_original.item.7 region=$formatted_original.region.0
@seal.formatted_original.region.0 ground.source_region_seal query=$formatted_original turn=$turn.input result=$formatted_original.result policy=$source.delimiters.default index=0 container_start=7 container_end=15 start=8 end=14 text="clover" origin=$formatted_original.region.0
@seal.formatted_original.item.0 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=0 kind=word start=0 end=6 gap="" text="Repeat" origin=$formatted_original.item.0
@seal.formatted_original.item.1 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=1 kind=literal start=7 end=15 gap=" " region=$formatted_original.region.0 origin=$formatted_original.item.1
@seal.formatted_original.item.2 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=2 kind=punct start=15 end=16 gap="" text="." origin=$formatted_original.item.2
@seal.formatted_original.item.3 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=3 kind=word start=17 end=23 gap=" " text="Answer" origin=$formatted_original.item.3
@seal.formatted_original.item.4 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=4 kind=word start=24 end=26 gap=" " text="in" origin=$formatted_original.item.4
@seal.formatted_original.item.5 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=5 kind=word start=27 end=30 gap=" " text="one" origin=$formatted_original.item.5
@seal.formatted_original.item.6 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=6 kind=word start=31 end=35 gap=" " text="word" origin=$formatted_original.item.6
@seal.formatted_original.item.7 ground.source_item_seal query=$formatted_original turn=$turn.input result=$formatted_original.result index=7 kind=punct start=35 end=36 gap="" text="." origin=$formatted_original.item.7
```
