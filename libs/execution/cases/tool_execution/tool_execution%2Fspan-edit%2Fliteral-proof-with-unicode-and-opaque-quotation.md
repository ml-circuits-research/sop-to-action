---
id: "tool_execution/span-edit/literal-proof-with-unicode-and-opaque-quotation"
stage: "tool_execution"
family: "span-edit"
origin: "eval/stages/span-edit-cases.mjs#tool_execution/span-edit/literal-proof-with-unicode-and-opaque-quotation"
inputOrder: ["turn","clause","passage","goal","fixture_policy","fixture_method","step","rule.0","rule.1","rule.2","scan"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@fixture_policy tool.edit_policy boundary=word quotes=opaque case=initial max_chars=1200 max_candidates=100 word_joiner="'" word_joiner="’" equivalent="’'" quote_open="“" quote_open="‘" quote_close="”" quote_close="’"
```

## Request

```sop
@turn turn.input text="Expand the contractions in this passage: 🧪  We’re outside.\r\n“we're here,” she wrote.\r\nI'm still here; WE'RE elsewhere.\t"
@clause syntax.clause form=imperative verb="Expand"
@passage turn.passage turn=$turn boundary="edit" directive_end=39 start=41 end=120 text="🧪  We’re outside.\r\n“we're here,” she wrote.\r\nI'm still here; WE'RE elsewhere.\t"
@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions
@fixture_method plan.edit_method requirement=expand_contractions family=fixture policy=$fixture_policy claim=literal_edit
@step plan.edit_step goal=$goal passage=$passage method=$fixture_method policy=$fixture_policy claim=literal_edit rule=$rule.0 rule=$rule.1 rule=$rule.2
@rule.0 tool.edit_rule family=fixture from="we're" to="we are"
@rule.1 tool.edit_rule family=fixture from="I'm" to="I am"
@rule.2 tool.edit_rule family=fixture from="I" to="The author"
@scan tool.edit_scan plan=$step passage=$passage policy=$fixture_policy rule=$rule.0 rule=$rule.1 rule=$rule.2 input=$step input=$passage input=$fixture_policy input=$rule.0 input=$rule.1 input=$rule.2
```

## Result

### Variant 1

```sop
@span.0 tool.edit_span passage=$passage rule=$rule.0 start=4 end=9 original="We’re" replacement="We are"
@span.1 tool.edit_span passage=$passage rule=$rule.1 start=46 end=49 original="I'm" replacement="I am"
@result tool.edit_result plan=$step passage=$passage status=changed span=$span.0 span=$span.1 text="🧪  We are outside.\r\n“we're here,” she wrote.\r\nI am still here; WE'RE elsewhere.\t"
```
