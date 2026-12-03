---
id: "syntax_to_plan/source-claim/negative-first-with-an-article"
stage: "syntax_to_plan"
family: "source-claim"
origin: "eval/stages/claim-cases.mjs#syntax_to_plan/source-claim/negative-first-with-an-article"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="The student is not an apprentice. The student is an apprentice. Do these statements contradict?"
@a.subject syntax.nominal head="student" dependent="The"
@a syntax.clause form=declarative verb="is" subject=$a.subject complement=$a.predicate
@a.predicate syntax.nominal head="apprentice" dependent="an"
@b.subject syntax.nominal head="student" dependent="The"
@b syntax.clause form=declarative verb="is" subject=$b.subject complement=$b.predicate negation="not"
@b.predicate syntax.nominal head="apprentice" dependent="an"
@question syntax.clause form=interrogative subject=$question.subject auxiliary="Do" verb="contradict"
@question.subject syntax.nominal head="statements" dependent="these"
```

## Result

### Variant 1

```sop
@proposition.1 plan.claim_assertion turn=$turn source=$b subject=$b.subject predicate=$b.predicate ordinal=1 body="The student is not an apprentice" subject_key="the student" predicate_key="apprentice" polarity=negative
@proposition.2 plan.claim_assertion turn=$turn source=$a subject=$a.subject predicate=$a.predicate ordinal=2 body="The student is an apprentice" subject_key="the student" predicate_key="apprentice" polarity=positive
@pair plan.claim_pair turn=$turn request=$question first=$proposition.1 second=$proposition.2 reading=shared_scope
```
