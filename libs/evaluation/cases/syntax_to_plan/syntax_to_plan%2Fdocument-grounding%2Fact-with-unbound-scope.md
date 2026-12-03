---
id: "syntax_to_plan/document-grounding/act-with-unbound-scope"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/act-with-unbound-scope"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write an email to Aleks asking for a replacement and send it."
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="email" dependent="an"
@to syntax.relation marker="to" from=$document to=$recipient
@recipient syntax.nominal head="Aleks"
@purpose syntax.relation from=$document to=$ask
@ask syntax.clause form=nonfinite verb="asking"
@for syntax.relation marker="for" from=$ask to=$requested
@requested syntax.nominal head="replacement" dependent="a"
@group syntax.coordination conjunct=$write conjunct=$send conjunction="and"
@send syntax.clause form=imperative verb="send" complement=$it
@it syntax.nominal head="it"
```

## Result

### Variant 1

```sop
@goal plan.document_goal request=$turn clause=$write artifact=$document format=email
@audience plan.document_role goal=$goal role=audience value="Aleks" evidence=$to target=$recipient
@act plan.document_act goal=$goal act=request object="a replacement" predicate=$ask evidence=$purpose object_source=$requested object_relation=$for
@act-role plan.document_role goal=$goal role=purpose evidence=$purpose target=$requested predicate=$ask value="request a replacement"
@extra-clause plan.document_hole goal=$goal reason=unbound_scope evidence=$send
@extra-object plan.document_hole goal=$goal reason=unbound_scope evidence=$it
@coordination plan.document_hole goal=$goal reason=unbound_scope evidence=$group
```
