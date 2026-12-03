---
id: "session_export/literal-document-artifact/message"
stage: "session_export"
family: "literal-document-artifact"
origin: "independent contract fixture: literal-document-artifact"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@turn turn.input text="Draft a message: The tram runs until 22:00. 🛤"
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=15 start=17 end=46 text="The tram runs until 22:00. 🛤"
@directive syntax.clause form=imperative verb="Draft" complement=$noun
@noun syntax.nominal head="message"
@goal plan.document_goal request=$turn clause=$directive artifact=$noun format=message
@content plan.document_role goal=$goal role=content value="The tram runs until 22:00. 🛤" evidence=$passage
@ready plan.document_ready goal=$goal format=message content_role=$content content="The tram runs until 22:00. 🛤"
@step plan.document_step ready=$ready layout=$layout passage=$passage content="The tram runs until 22:00. 🛤"
@layout cnl.document_layout format=message addressed=false template=$layout.template
@layout.template cnl.template scope=document_layout status=literal pattern="{content}"
```

## Request

```sop
@call tool.template_render source=$step template=$layout.template input=$step input=$layout.template
@result tool.template_result invocation=$call value="The tram runs until 22:00. 🛤"
@reply.template cnl.template scope=document status=document_literal pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=document_literal text="The tram runs until 22:00. 🛤"
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=message text="The tram runs until 22:00. 🛤" turn=7 reply_id="reply" evidence_id="result"
```
