---
id: "syntax_to_plan/source-claim/relation-scope-cannot-be-ignored"
stage: "syntax_to_plan"
family: "source-claim"
origin: "eval/stages/claim-cases.mjs#syntax_to_plan/source-claim/relation-scope-cannot-be-ignored"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="The device is a sensor. The device is not a sensor. Do these statements contradict?"
@a.subject syntax.nominal head="device" dependent="The"
@a syntax.clause form=declarative verb="is" subject=$a.subject complement=$a.predicate
@a.predicate syntax.nominal head="sensor" dependent="a"
@b.subject syntax.nominal head="device" dependent="The"
@b syntax.clause form=declarative verb="is" subject=$b.subject complement=$b.predicate negation="not"
@b.predicate syntax.nominal head="sensor" dependent="a"
@question syntax.clause form=interrogative subject=$question.subject auxiliary="Do" verb="contradict"
@question.subject syntax.nominal head="statements" dependent="these"
@condition syntax.relation from=$b to=$a marker="if"
```

## Result

### Variant 1

```sop
# empty
```
