---
id: "plan_to_tool/extract-required-content/routes-each-requirement-to-segmentation"
stage: "plan_to_tool"
family: "extract-required-content"
origin: "eval/stages/extract-cases.mjs#plan_to_tool/extract-required-content/routes-each-requirement-to-segmentation"
inputOrder: ["passage","header","action","clause","goal","method.extract","step"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@passage session.artifact kind=email turn=1 reply_id="delivered" evidence_id="rendered" required_count=2 text="To: Mira\n\nThe committee met. Please send the agenda. Thanks again."
@header session.required_unit artifact=$passage role=content predicate=preserve argument="example" origin_id="header" origin_turn=1 budget=structural start=0 end=10 text="To: Mira\n\n"
@action session.required_unit artifact=$passage role=content predicate=preserve argument="example" origin_id="action" origin_turn=1 budget=sentence start=29 end=52 text="Please send the agenda."
```

## Request

```sop
@clause syntax.clause form=imperative verb="Shorten"
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=1 strict_reduction=true
@method.extract plan.extract_method default_limit=2 max_limit=8 max_chars=16000 max_sentences=160 recurrence_weight=100 lead_bonus=4 separator=" " stop_word="a" stop_word="an" stop_word="and" stop_word="are" stop_word="as" stop_word="at" stop_word="be" stop_word="but" stop_word="by" stop_word="for" stop_word="from" stop_word="had" stop_word="has" stop_word="have" stop_word="he" stop_word="in" stop_word="is" stop_word="it" stop_word="its" stop_word="of" stop_word="on" stop_word="or" stop_word="she" stop_word="that" stop_word="the" stop_word="their" stop_word="they" stop_word="this" stop_word="to" stop_word="was" stop_word="were" stop_word="which" stop_word="with"
@step plan.extract_step goal=$goal passage=$passage method=$method.extract mode=exact limit=1 strict_reduction=true required_unit=$action required_unit=$header
```

## Result

### Variant 1

```sop
@call tool.segment_extract input=$step input=$passage input=$method.extract input=$action input=$header
```
