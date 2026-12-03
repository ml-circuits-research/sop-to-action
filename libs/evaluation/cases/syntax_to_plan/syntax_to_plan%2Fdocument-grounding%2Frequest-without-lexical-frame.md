---
id: "syntax_to_plan/document-grounding/request-without-lexical-frame"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/request-without-lexical-frame"
withoutDefaults: ["document.frame.asking"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write an email to Aleks asking for a replacement."
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="email" dependent="an"
@to syntax.relation marker="to" from=$document to=$recipient
@recipient syntax.nominal head="Aleks"
@purpose syntax.relation from=$document to=$ask
@ask syntax.clause form=nonfinite verb="asking"
@for syntax.relation marker="for" from=$ask to=$requested
@requested syntax.nominal head="replacement" dependent="a"
```

## Result

### Variant 1

```sop
@goal plan.document_goal request=$turn clause=$write artifact=$document format=email
@audience plan.document_role goal=$goal role=audience value="Aleks" evidence=$to target=$recipient
@missing plan.document_hole goal=$goal reason=missing_content
@extra-clause plan.document_hole goal=$goal reason=unbound_scope evidence=$ask
@extra-object plan.document_hole goal=$goal reason=unbound_scope evidence=$requested
@extra-link plan.document_hole goal=$goal reason=unbound_scope evidence=$purpose
@extra-for plan.document_hole goal=$goal reason=unbound_scope evidence=$for
```
