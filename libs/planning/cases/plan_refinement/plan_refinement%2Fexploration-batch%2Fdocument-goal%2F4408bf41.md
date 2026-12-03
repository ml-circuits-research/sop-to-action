---
id: "plan_refinement/exploration-batch/document-goal/4408bf41"
stage: "plan_refinement"
family: "document-goal"
origin: "eval/stages/document-compose-cases.mjs#plan_refinement/document-compose/literal-definite-recipient; intervention removes plan.document_goal with its dependent input closure"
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
@recipient syntax.nominal dependent="the" head="registrar"
@address syntax.relation marker="to" from=$directive to=$recipient
@turn turn.input text="Draft a letter to the registrar with this body: Opening sentence.\r\nUse {object} verbatim. 💡"
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=31 marker_start=32 marker_end=46 start=48 end=92 text="Opening sentence.\r\nUse {object} verbatim. 💡"
```

## Checks

### Forbidden

```sop
@unlicensed plan.document_step
```
