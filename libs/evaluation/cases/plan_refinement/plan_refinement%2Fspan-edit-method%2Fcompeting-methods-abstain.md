---
id: "plan_refinement/span-edit-method/competing-methods-abstain"
stage: "plan_refinement"
family: "span-edit-method"
origin: "eval/stages/edit-pipeline-cases.mjs#plan_refinement/span-edit-method/competing-methods-abstain"
inputOrder: ["turn","directive","terms","passage","goal","policy","lexeme","method"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@policy tool.edit_policy boundary=word quotes=literal max_chars=1000 max_candidates=8
```

## Request

```sop
@turn turn.input text="Expand contractions: one example."
@directive syntax.clause form=imperative verb="Expand" complement=$terms
@terms syntax.nominal head="contractions"
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=19 start=21 end=33 text="one example."
@goal plan.edit_goal source=$directive passage=$passage requirement=expand_contractions
@lexeme tool.edit_rule family=fixture from="one" to="two"
@method plan.edit_method requirement=expand_contractions family=fixture policy=$policy claim=literal_edit
```

## Result

### Variant 1

```sop
# empty
```
