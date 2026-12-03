---
id: "plan_refinement/exploration-batch/document-goal/2bae22ad"
stage: "plan_refinement"
family: "document-goal"
origin: "eval/stages/document-compose-cases.mjs#plan_refinement/document-compose/bound-request; intervention removes plan.document_goal with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@directive syntax.clause form=imperative verb="Draft" complement=$document
@document syntax.nominal dependent="a" head="letter"
@recipient syntax.nominal head="Mira"
@address syntax.relation marker="to" from=$directive to=$recipient
@turn turn.input text="Draft a letter to Mira to request the agenda."
@predicate syntax.clause form=nonfinite verb="request" complement=$object
@purpose syntax.relation marker="to" from=$directive to=$predicate
@object syntax.nominal dependent="the" head="agenda"
```

## Checks

### Forbidden

```sop
@unlicensed plan.document_step
```
