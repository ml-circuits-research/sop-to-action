---
id: "plan_refinement/document-compose/literal-definite-recipient"
stage: "plan_refinement"
family: "document-compose"
origin: "eval/stages/document-compose-cases.mjs#plan_refinement/document-compose/literal-definite-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@directive syntax.clause form=imperative verb="Draft" complement=$document
@document syntax.nominal dependent="a" head="letter"
@recipient syntax.nominal dependent="the" head="registrar"
@address syntax.relation marker="to" from=$directive to=$recipient
@goal plan.document_goal request=$turn clause=$directive artifact=$document format=letter
@audience plan.document_role goal=$goal role=audience value="the registrar" evidence=$address target=$recipient
@turn turn.input text="Draft a letter to the registrar with this body: Opening sentence.\r\nUse {object} verbatim. 💡"
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=31 marker_start=32 marker_end=46 start=48 end=92 text="Opening sentence.\r\nUse {object} verbatim. 💡"
@content plan.document_role goal=$goal role=content evidence=$passage value="Opening sentence.\r\nUse {object} verbatim. 💡"
@ready plan.document_ready goal=$goal format=letter audience="the registrar" content_role=$content content="Opening sentence.\r\nUse {object} verbatim. 💡"
```

## Result

### Variant 1

```sop
@step plan.document_step ready=$ready passage=$passage content="Opening sentence.\r\nUse {object} verbatim. 💡" audience="the registrar" audience_role=$audience layout=$document.letter.recipient
```
