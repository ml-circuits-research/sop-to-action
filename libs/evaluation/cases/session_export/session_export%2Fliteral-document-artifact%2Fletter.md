---
id: "session_export/literal-document-artifact/letter"
stage: "session_export"
family: "literal-document-artifact"
origin: "independent contract fixture: literal-document-artifact"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@turn turn.input text="Draft a letter to Inez: The old timetable remains in force.\r\nKeep {name}."
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=22 start=24 end=73 text="The old timetable remains in force.\r\nKeep {name}."
@directive syntax.clause form=imperative verb="Draft" complement=$noun
@noun syntax.nominal head="letter"
@recipient syntax.nominal head="Inez"
@to syntax.relation from=$directive to=$recipient marker="to"
@goal plan.document_goal request=$turn clause=$directive artifact=$noun format=letter
@content plan.document_role goal=$goal role=content value="The old timetable remains in force.\r\nKeep {name}." evidence=$passage
@audience plan.document_role goal=$goal role=audience value="Inez" evidence=$to target=$recipient
@ready plan.document_ready goal=$goal format=letter content_role=$content content="The old timetable remains in force.\r\nKeep {name}." audience="Inez"
@step plan.document_step ready=$ready layout=$layout passage=$passage content="The old timetable remains in force.\r\nKeep {name}." audience="Inez" audience_role=$audience
@layout cnl.document_layout format=letter addressed=true template=$layout.template address=salutation
@layout.template cnl.template scope=document_layout status=literal pattern="{heading}{content}"
```

## Request

```sop
@call tool.template_render source=$step template=$layout.template input=$step input=$layout.template
@result tool.template_result invocation=$call value="Dear Inez,\n\nThe old timetable remains in force.\r\nKeep {name}." required_count=1
@rendered.address tool.template_unit result=$result field=audience budget=structural start=0 end=12 text="Dear Inez,\n\n"
@reply.template cnl.template scope=document status=document_literal pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=document_literal text="Dear Inez,\n\nThe old timetable remains in force.\r\nKeep {name}."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=letter text="Dear Inez,\n\nThe old timetable remains in force.\r\nKeep {name}." turn=7 reply_id="reply" evidence_id="result" required_count=1
@structural session.required_unit artifact=$artifact role=audience predicate=address argument="Inez" budget=structural text="Dear Inez,\n\n" start=0 end=12 origin_id="rendered.address" origin_turn=7
```
