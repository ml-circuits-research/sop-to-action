---
id: "result_to_reply/span-edit-method/verified-literal-result-uses-source-text"
stage: "result_to_reply"
family: "span-edit-method"
origin: "eval/stages/edit-pipeline-cases.mjs#result_to_reply/span-edit-method/verified-literal-result-uses-source-text"
inputOrder: ["turn","directive","terms","passage","goal","policy","lexeme","method","step","span","result"]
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
@step plan.edit_step goal=$goal passage=$passage method=$method policy=$policy rule=$lexeme claim=literal_edit
@span tool.edit_span passage=$passage rule=$lexeme start=0 end=3 original="one" replacement="two"
@result tool.edit_result plan=$step passage=$passage status=changed span=$span text="two example."
```

## Result

### Variant 1

```sop
@render cnl.render input=$result input=$edit.changed
```
