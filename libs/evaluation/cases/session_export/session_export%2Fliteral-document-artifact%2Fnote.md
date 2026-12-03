---
id: "session_export/literal-document-artifact/note"
stage: "session_export"
family: "literal-document-artifact"
origin: "independent contract fixture: literal-document-artifact"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@turn turn.input text="Draft a note: Return the brass key before dusk."
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=12 start=14 end=47 text="Return the brass key before dusk."
@directive syntax.clause form=imperative verb="Draft" complement=$noun
@noun syntax.nominal head="note"
@goal plan.document_goal request=$turn clause=$directive artifact=$noun format=note
@content plan.document_role goal=$goal role=content value="Return the brass key before dusk." evidence=$passage
@ready plan.document_ready goal=$goal format=note content_role=$content content="Return the brass key before dusk."
@step plan.document_step ready=$ready layout=$layout passage=$passage content="Return the brass key before dusk."
@layout cnl.document_layout format=note addressed=false template=$layout.template
@layout.template cnl.template scope=document_layout status=literal pattern="{content}"
```

## Request

```sop
@call tool.template_render source=$step template=$layout.template input=$step input=$layout.template
@result tool.template_result invocation=$call value="Return the brass key before dusk."
@reply.template cnl.template scope=document status=document_literal pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=document_literal text="Return the brass key before dusk."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=note text="Return the brass key before dusk." turn=7 reply_id="reply" evidence_id="result"
```
