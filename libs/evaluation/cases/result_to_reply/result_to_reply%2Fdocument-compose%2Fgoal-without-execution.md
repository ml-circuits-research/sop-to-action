---
id: "result_to_reply/document-compose/goal-without-execution"
stage: "result_to_reply"
family: "document-compose"
origin: "eval/stages/document-compose-cases.mjs#result_to_reply/document-compose/goal-without-execution"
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
@turn turn.input text="Draft a letter to Mira."
```

## Result

### Variant 1

```sop
@render cnl.render input=$goal input=$document.reply.unavailable
```
