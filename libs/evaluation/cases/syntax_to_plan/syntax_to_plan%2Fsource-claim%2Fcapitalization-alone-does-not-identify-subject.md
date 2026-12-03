---
id: "syntax_to_plan/source-claim/capitalization-alone-does-not-identify-subject"
stage: "syntax_to_plan"
family: "source-claim"
origin: "eval/stages/claim-cases.mjs#syntax_to_plan/source-claim/capitalization-alone-does-not-identify-subject"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Someone is a hiker. Someone is not a hiker. Do these statements contradict?"
@a.subject syntax.nominal head="Someone"
@a syntax.clause form=declarative verb="is" subject=$a.subject complement=$a.predicate
@a.predicate syntax.nominal head="hiker" dependent="a"
@b.subject syntax.nominal head="Someone"
@b syntax.clause form=declarative verb="is" subject=$b.subject complement=$b.predicate negation="not"
@b.predicate syntax.nominal head="hiker" dependent="a"
@question syntax.clause form=interrogative subject=$question.subject auxiliary="Do" verb="contradict"
@question.subject syntax.nominal head="statements" dependent="these"
```

## Result

### Variant 1

```sop
# empty
```
