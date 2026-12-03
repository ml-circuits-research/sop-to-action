---
id: "session_export/literal-document-address-evidence/duplicate-rendered-audience-is-ambiguous"
stage: "session_export"
family: "literal-document-address-evidence"
origin: "independent contract fixture: literal-document-address-evidence"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@turn turn.input text="Draft a letter to Aida: The new meeting starts on time."
@passage turn.passage turn=$turn boundary="nlu.envelope.document" directive_end=22 start=24 end=55 text="The new meeting starts on time."
@directive syntax.clause form=imperative verb="Draft" complement=$noun
@noun syntax.nominal head="letter"
@recipient syntax.nominal head="Aida"
@to syntax.relation from=$directive to=$recipient marker="to"
@goal plan.document_goal request=$turn clause=$directive artifact=$noun format=letter
@content plan.document_role goal=$goal role=content value="The new meeting starts on time." evidence=$passage
@audience plan.document_role goal=$goal role=audience value="Aida" evidence=$to target=$recipient
@ready plan.document_ready goal=$goal format=letter content_role=$content content="The new meeting starts on time." audience="Aida"
@step plan.document_step ready=$ready layout=$layout passage=$passage content="The new meeting starts on time." audience="Aida" audience_role=$audience
@layout cnl.document_layout format=letter addressed=true template=$layout.template address=salutation
@layout.template cnl.template scope=document_layout status=literal pattern="{heading}{content}"
```

## Request

```sop
@call tool.template_render source=$step template=$layout.template input=$step input=$layout.template
@result tool.template_result invocation=$call value="Dear Aida,\n\nThe new meeting starts on time." required_count=1
@rendered.address tool.template_unit result=$result field=audience budget=structural start=0 end=12 text="Dear Aida,\n\n"
@reply.template cnl.template scope=document status=document_literal pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=document_literal text="Dear Aida,\n\nThe new meeting starts on time."
@extra tool.template_unit result=$result field=audience budget=structural start=0 end=12 text="Dear Aida,\n\n"
```

## Result

### Variant 1

```sop
# empty
```
