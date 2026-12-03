---
id: "session_export/literal-document-artifact/announcement"
stage: "session_export"
family: "literal-document-artifact"
origin: "independent contract fixture: literal-document-artifact"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@turn turn.input text="Draft a announcement: A new entrance opens tomorrow.\nUse the north stairs."
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=20 start=22 end=74 text="A new entrance opens tomorrow.\nUse the north stairs."
@directive syntax.clause form=imperative verb="Draft" complement=$noun
@noun syntax.nominal head="announcement"
@goal plan.document_goal request=$turn clause=$directive artifact=$noun format=announcement
@content plan.document_role goal=$goal role=content value="A new entrance opens tomorrow.\nUse the north stairs." evidence=$passage
@ready plan.document_ready goal=$goal format=announcement content_role=$content content="A new entrance opens tomorrow.\nUse the north stairs."
@step plan.document_step ready=$ready layout=$layout passage=$passage content="A new entrance opens tomorrow.\nUse the north stairs."
@layout cnl.document_layout format=announcement addressed=false template=$layout.template
@layout.template cnl.template scope=document_layout status=literal pattern="{content}"
```

## Request

```sop
@call tool.template_render source=$step template=$layout.template input=$step input=$layout.template
@result tool.template_result invocation=$call value="A new entrance opens tomorrow.\nUse the north stairs."
@reply.template cnl.template scope=document status=document_literal pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=document_literal text="A new entrance opens tomorrow.\nUse the north stairs."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=announcement text="A new entrance opens tomorrow.\nUse the north stairs." turn=7 reply_id="reply" evidence_id="result"
```
