---
id: "syntax_to_plan/exploration-batch/reshape-passage/47e7e63a"
stage: "syntax_to_plan"
family: "reshape-passage"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/additional-action; intervention removes turn.passage with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write an email to Aleks and send it using this text: The equipment arrives on Tuesday.\r\n  Keep the access road clear."
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="email" dependent="an"
@to syntax.relation marker="to" from=$document to=$recipient
@recipient syntax.nominal head="Aleks"
@group syntax.coordination conjunct=$write conjunct=$send conjunction="and"
@send syntax.clause form=imperative verb="send" complement=$it
@it syntax.nominal head="it"
```

## Checks

### Forbidden

```sop
@unlicensed plan.reshape_goal
```
