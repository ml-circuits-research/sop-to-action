---
id: "plan_refinement/exploration-batch/retained-summary-budget/exact-short-notice"
stage: "plan_refinement"
family: "retained-summary-budget"
origin: "Independently authored input and boundary constraint"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Summarize"
@turn turn.input text="Summarize the passage.\n\nThe valve opens at dawn. Staff inspect it at noon. Close the gate after dusk."
@passage turn.passage turn=$turn boundary="paragraph" directive_end=22 start=24 end=101 text="The valve opens at dawn. Staff inspect it at noon. Close the gate after dusk."
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=2
```

## Checks

### Required

```sop
@bound plan.extract_step goal=$goal passage=$passage mode=exact limit=2
```
