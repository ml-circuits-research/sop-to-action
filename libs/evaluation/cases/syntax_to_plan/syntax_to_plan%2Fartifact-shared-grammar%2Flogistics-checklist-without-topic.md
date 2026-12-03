---
id: "syntax_to_plan/artifact-shared-grammar/logistics-checklist-without-topic"
stage: "syntax_to_plan"
family: "artifact-shared-grammar"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-shared-grammar/logistics-checklist-without-topic"
variants: [{"name":"Expected output","mode":"pattern","absent":{"goal":["count","topic","topic_source"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Prepare the checklist."
@request syntax.clause form=imperative verb="Prepare" complement=$object
@object syntax.nominal head="checklist" dependent="the"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=checklist
```
