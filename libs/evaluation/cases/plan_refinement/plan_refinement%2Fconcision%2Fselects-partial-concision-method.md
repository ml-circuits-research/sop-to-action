---
id: "plan_refinement/concision/selects-partial-concision-method"
stage: "plan_refinement"
family: "concision"
origin: "eval/stages/concision-cases.mjs#plan_refinement/concision/selects-partial-concision-method"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Polish this more concise: In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=24 start=26 end=132 text="In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@directive syntax.clause form=imperative verb="Polish" complement=$target modifier="concise"
@target syntax.nominal head="more" dependent="this"
@goal plan.edit_goal source=$directive passage=$passage requirement=concision
```

## Result

### Variant 1

```sop
@step plan.edit_step goal=$goal passage=$passage method=$edit.concision policy=$edit.prose claim=partial_edit rule=$edit.concision.concession rule=$edit.concision.daily rule=$edit.concision.later rule=$edit.concision.present rule=$edit.concision.purpose rule=$edit.concision.reason rule=$edit.concision.reason_owing rule=$edit.concision.topic
```
