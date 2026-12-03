---
id: "tool_execution/span-edit/literal-mode-can-edit-inside-words"
stage: "tool_execution"
family: "span-edit"
origin: "eval/stages/span-edit-cases.mjs#tool_execution/span-edit/literal-mode-can-edit-inside-words"
inputOrder: ["turn","clause","passage","goal","fixture_policy","fixture_method","step","rule.0","scan"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@fixture_policy tool.edit_policy boundary=literal quotes=literal max_chars=1200 max_candidates=100
```

## Request

```sop
@turn turn.input text="Expand the contractions in this passage: snowfall"
@clause syntax.clause form=imperative verb="Expand"
@passage turn.passage turn=$turn boundary="edit" directive_end=39 start=41 end=49 text="snowfall"
@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions
@fixture_method plan.edit_method requirement=expand_contractions family=fixture policy=$fixture_policy claim=literal_edit
@step plan.edit_step goal=$goal passage=$passage method=$fixture_method policy=$fixture_policy claim=literal_edit rule=$rule.0
@rule.0 tool.edit_rule family=fixture from="fall" to="drift"
@scan tool.edit_scan plan=$step passage=$passage policy=$fixture_policy rule=$rule.0 input=$step input=$passage input=$fixture_policy input=$rule.0
```

## Result

### Variant 1

```sop
@span.0 tool.edit_span passage=$passage rule=$rule.0 start=4 end=8 original="fall" replacement="drift"
@result tool.edit_result plan=$step passage=$passage status=changed span=$span.0 text="snowdrift"
```
