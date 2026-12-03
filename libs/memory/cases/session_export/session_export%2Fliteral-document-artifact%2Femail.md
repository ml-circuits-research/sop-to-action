---
id: "session_export/literal-document-artifact/email"
stage: "session_export"
family: "literal-document-artifact"
origin: "independent contract fixture: literal-document-artifact"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@turn turn.input text="Draft a email to Ada Chen: Please review the schedule.\n\nRegards, Ada"
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=25 start=27 end=68 text="Please review the schedule.\n\nRegards, Ada"
@directive syntax.clause form=imperative verb="Draft" complement=$noun
@noun syntax.nominal head="email"
@recipient syntax.nominal head="Ada Chen"
@to syntax.relation from=$directive to=$recipient marker="to"
@goal plan.document_goal request=$turn clause=$directive artifact=$noun format=email
@content plan.document_role goal=$goal role=content value="Please review the schedule.\n\nRegards, Ada" evidence=$passage
@audience plan.document_role goal=$goal role=audience value="Ada Chen" evidence=$to target=$recipient
@ready plan.document_ready goal=$goal format=email content_role=$content content="Please review the schedule.\n\nRegards, Ada" audience="Ada Chen"
@step plan.document_step ready=$ready layout=$layout passage=$passage content="Please review the schedule.\n\nRegards, Ada" audience="Ada Chen" audience_role=$audience
@layout cnl.document_layout format=email addressed=true template=$layout.template address=recipient
@layout.template cnl.template scope=document_layout status=literal pattern="{heading}{content}"
```

## Request

```sop
@call tool.template_render source=$step template=$layout.template input=$step input=$layout.template
@result tool.template_result invocation=$call value="To: Ada Chen\n\nPlease review the schedule.\n\nRegards, Ada" required_count=1
@rendered.address tool.template_unit result=$result field=audience budget=structural start=0 end=14 text="To: Ada Chen\n\n"
@reply.template cnl.template scope=document status=document_literal pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=document_literal text="To: Ada Chen\n\nPlease review the schedule.\n\nRegards, Ada"
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=email text="To: Ada Chen\n\nPlease review the schedule.\n\nRegards, Ada" turn=7 reply_id="reply" evidence_id="result" required_count=1
@structural session.required_unit artifact=$artifact role=audience predicate=address argument="Ada Chen" budget=structural text="To: Ada Chen\n\n" start=0 end=14 origin_id="rendered.address" origin_turn=7
```
