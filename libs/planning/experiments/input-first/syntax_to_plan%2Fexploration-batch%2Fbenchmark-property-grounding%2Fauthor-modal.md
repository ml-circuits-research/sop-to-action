---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/author-modal"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#author-modal; saved reader SOP capture 11"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Can you name the author of Middlemarch?"
@x0 syntax.clause form=interrogative auxiliary="Can" verb="name" subject=$x1 complement=$x2
@x1 syntax.nominal head="you"
@x2 syntax.nominal dependent="the" head="author"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="Middlemarch"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=author label="Middlemarch"
```
