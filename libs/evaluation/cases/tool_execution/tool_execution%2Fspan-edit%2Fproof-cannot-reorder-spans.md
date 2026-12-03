---
id: "tool_execution/span-edit/proof-cannot-reorder-spans"
stage: "tool_execution"
family: "span-edit"
origin: "eval/stages/span-edit-cases.mjs#tool_execution/span-edit/proof-cannot-reorder-spans"
inputOrder: ["turn","clause","passage","goal","fixture_policy","fixture_method","step","rule.0","rule.1","rule.2","span.0","span.1","apply"]
variants: [{"name":"Expected output","mode":"pattern","absent":{"result":["text","span"]}}]
---

## Context

```sop
@fixture_policy tool.edit_policy boundary=word quotes=opaque case=initial max_chars=1200 max_candidates=100 word_joiner="'" word_joiner="’" equivalent="’'" quote_open="“" quote_open="‘" quote_close="”" quote_close="’"
```

## Request

```sop
@turn turn.input text="Expand the contractions in this passage: We’re ready. We’re late."
@clause syntax.clause form=imperative verb="Expand"
@passage turn.passage turn=$turn boundary="edit" directive_end=39 start=41 end=65 text="We’re ready. We’re late."
@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions
@fixture_method plan.edit_method requirement=expand_contractions family=fixture policy=$fixture_policy claim=literal_edit
@step plan.edit_step goal=$goal passage=$passage method=$fixture_method policy=$fixture_policy claim=literal_edit rule=$rule.0 rule=$rule.1 rule=$rule.2
@rule.0 tool.edit_rule family=fixture from="we're" to="we are"
@rule.1 tool.edit_rule family=fixture from="I'm" to="I am"
@rule.2 tool.edit_rule family=fixture from="I" to="The author"
@span.0 tool.edit_span passage=$passage rule=$rule.0 start=13 end=18 original="We’re" replacement="We are"
@span.1 tool.edit_span passage=$passage rule=$rule.0 start=0 end=5 original="We’re" replacement="We are"
@apply tool.edit_apply plan=$step passage=$passage policy=$fixture_policy rule=$rule.0 rule=$rule.1 rule=$rule.2 input=$step input=$passage input=$fixture_policy input=$rule.0 input=$rule.1 input=$rule.2 input=$span.0 input=$span.1 status=ready span=$span.0 span=$span.1
```

## Result

### Variant 1

```sop
@result tool.edit_result plan=$step passage=$passage status=invalid
```
