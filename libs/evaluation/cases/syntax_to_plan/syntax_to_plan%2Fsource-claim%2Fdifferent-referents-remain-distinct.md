---
id: "syntax_to_plan/source-claim/different-referents-remain-distinct"
stage: "syntax_to_plan"
family: "source-claim"
origin: "eval/stages/claim-cases.mjs#syntax_to_plan/source-claim/different-referents-remain-distinct"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="The device is a sensor. The switch is not a sensor. Do these statements contradict?"
@a.subject syntax.nominal head="device" dependent="The"
@a syntax.clause form=declarative verb="is" subject=$a.subject complement=$a.predicate
@a.predicate syntax.nominal head="sensor" dependent="a"
@b.subject syntax.nominal head="switch" dependent="The"
@b syntax.clause form=declarative verb="is" subject=$b.subject complement=$b.predicate negation="not"
@b.predicate syntax.nominal head="sensor" dependent="a"
@question syntax.clause form=interrogative subject=$question.subject auxiliary="Do" verb="contradict"
@question.subject syntax.nominal head="statements" dependent="these"
```

## Result

### Variant 1

```sop
@proposition.1 plan.claim_assertion turn=$turn source=$a subject=$a.subject predicate=$a.predicate ordinal=1 body="The device is a sensor" subject_key="the device" predicate_key="sensor" polarity=positive
@proposition.2 plan.claim_assertion turn=$turn source=$b subject=$b.subject predicate=$b.predicate ordinal=2 body="The switch is not a sensor" subject_key="the switch" predicate_key="sensor" polarity=negative
@pair plan.claim_pair turn=$turn request=$question first=$proposition.1 second=$proposition.2 reading=shared_scope
```
