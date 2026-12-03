---
id: "plan_refinement/document-compose/literal-ready-must-match-admitted-passage"
stage: "plan_refinement"
family: "document-compose"
origin: "eval/stages/document-compose-cases.mjs#plan_refinement/document-compose/literal-ready-must-match-admitted-passage"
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
@recipient syntax.nominal head="Mira"
@address syntax.relation marker="to" from=$directive to=$recipient
@goal plan.document_goal request=$turn clause=$directive artifact=$document format=letter
@audience plan.document_role goal=$goal role=audience value="Mira" evidence=$address target=$recipient
@turn turn.input text="Draft a letter to Mira with this body: Opening sentence.\r\nUse {object} verbatim. 💡"
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=22 marker_start=23 marker_end=37 start=39 end=83 text="Other body."
@content plan.document_role goal=$goal role=content evidence=$passage value="Opening sentence.\r\nUse {object} verbatim. 💡"
@ready plan.document_ready goal=$goal format=letter audience="Mira" content_role=$content content="Opening sentence.\r\nUse {object} verbatim. 💡"
```

## Result

### Variant 1

```sop
# empty
```
