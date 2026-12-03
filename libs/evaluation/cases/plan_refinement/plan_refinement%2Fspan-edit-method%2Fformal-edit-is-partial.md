---
id: "plan_refinement/span-edit-method/formal-edit-is-partial"
stage: "plan_refinement"
family: "span-edit-method"
origin: "eval/stages/edit-pipeline-cases.mjs#plan_refinement/span-edit-method/formal-edit-is-partial"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand contractions: one example."
@directive syntax.clause form=imperative verb="Expand" complement=$terms
@terms syntax.nominal head="contractions"
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=19 start=21 end=33 text="one example."
@goal plan.edit_goal source=$directive passage=$passage requirement=formal_register
```

## Result

### Variant 1

```sop
@step plan.edit_step goal=$goal passage=$passage method=$edit.formal policy=$edit.prose claim=partial_edit
```
