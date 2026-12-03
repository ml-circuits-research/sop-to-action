---
id: "session_export/export-addresses-current-turn/literal-edit-new-turn"
stage: "session_export"
family: "export-addresses-current-turn"
origin: "independent contract fixture: export-addresses-current-turn"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=19
@turn turn.input text="Expand contractions: We're ready. We'll leave.\r\n🗺"
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=19 start=21 end=50 text="We're ready. We'll leave.\r\n🗺"
@clause syntax.clause form=imperative verb="Expand"
@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions
@policy tool.edit_policy boundary=word quotes=literal max_chars=1000 max_candidates=8
@method plan.edit_method requirement=expand_contractions family=fixture policy=$policy claim=literal_edit
@rule.1 tool.edit_rule family=fixture from="We're" to="We are"
@rule.2 tool.edit_rule family=fixture from="We'll" to="We will"
@span.1 tool.edit_span passage=$passage rule=$rule.1 start=0 end=5 original="We're" replacement="We are"
@span.2 tool.edit_span passage=$passage rule=$rule.2 start=13 end=18 original="We'll" replacement="We will"
@editor plan.edit_step goal=$goal passage=$passage method=$method policy=$policy rule=$rule.1 rule=$rule.2 claim=literal_edit
```

## Request

```sop
@result tool.edit_result plan=$editor passage=$passage status=changed span=$span.1 span=$span.2 text="We are ready. We will leave.\r\n🗺"
@reply.template cnl.template scope=edit status=edit_changed pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=edit_changed text="We are ready. We will leave.\r\n🗺"
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=edited_text text="We are ready. We will leave.\r\n🗺" turn=19 reply_id="reply" evidence_id="result"
```
