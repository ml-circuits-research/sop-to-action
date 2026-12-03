---
id: "session_export/literal-document-artifact/post"
stage: "session_export"
family: "literal-document-artifact"
origin: "independent contract fixture: literal-document-artifact"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@turn turn.input text="Draft a post: 🌱 Spring planting starts Friday."
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=12 start=14 end=47 text="🌱 Spring planting starts Friday."
@directive syntax.clause form=imperative verb="Draft" complement=$noun
@noun syntax.nominal head="post"
@goal plan.document_goal request=$turn clause=$directive artifact=$noun format=post
@content plan.document_role goal=$goal role=content value="🌱 Spring planting starts Friday." evidence=$passage
@ready plan.document_ready goal=$goal format=post content_role=$content content="🌱 Spring planting starts Friday."
@step plan.document_step ready=$ready layout=$layout passage=$passage content="🌱 Spring planting starts Friday."
@layout cnl.document_layout format=post addressed=false template=$layout.template
@layout.template cnl.template scope=document_layout status=literal pattern="{content}"
```

## Request

```sop
@call tool.template_render source=$step template=$layout.template input=$step input=$layout.template
@result tool.template_result invocation=$call value="🌱 Spring planting starts Friday."
@reply.template cnl.template scope=document status=document_literal pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=document_literal text="🌱 Spring planting starts Friday."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=post text="🌱 Spring planting starts Friday." turn=7 reply_id="reply" evidence_id="result"
```
