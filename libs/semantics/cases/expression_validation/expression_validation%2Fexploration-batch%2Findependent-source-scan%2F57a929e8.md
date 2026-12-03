---
id: "expression_validation/exploration-batch/independent-source-scan/57a929e8"
stage: "expression_validation"
family: "independent-source-scan"
origin: "eval/stages/source-form-cases.mjs#expression_validation/source-forms/formatted-source-tape-rechecks-both-fragments; intervention removes source.scan_result with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Repeat “clover”. Answer in one word."
@formatted_original tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@receipt.formatted_original exec.receipt activation=formatted_original scope=source_analysis operation=tool.scan_source writes=formatted_original.result writes=formatted_original.region.0 writes=formatted_original.item.0 writes=formatted_original.item.1 writes=formatted_original.item.2 writes=formatted_original.item.3 writes=formatted_original.item.4 writes=formatted_original.item.5 writes=formatted_original.item.6 writes=formatted_original.item.7
@formatted_fresh tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@receipt.formatted_fresh exec.receipt activation=formatted_fresh scope=expression_analysis operation=tool.scan_source writes=formatted_fresh.result writes=formatted_fresh.region.0 writes=formatted_fresh.item.0 writes=formatted_fresh.item.1 writes=formatted_fresh.item.2 writes=formatted_fresh.item.3 writes=formatted_fresh.item.4 writes=formatted_fresh.item.5 writes=formatted_fresh.item.6 writes=formatted_fresh.item.7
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

## Checks

### Forbidden

```sop
@unlicensed ground.source_tape_seal
```
