---
id: "session_export/span-edit-method/literal-edit-retains-exact-public-text"
stage: "session_export"
family: "span-edit-method"
origin: "eval/stages/edit-pipeline-cases.mjs#session_export/span-edit-method/literal-edit-retains-exact-public-text"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand contractions: one example."
@directive syntax.clause form=imperative verb="Expand" complement=$terms
@terms syntax.nominal head="contractions"
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=19 start=21 end=33 text="one example."
@goal plan.edit_goal source=$directive passage=$passage requirement=expand_contractions
@policy tool.edit_policy boundary=word quotes=literal max_chars=1000 max_candidates=8
@lexeme tool.edit_rule family=fixture from="one" to="two"
@method plan.edit_method requirement=expand_contractions family=fixture policy=$policy claim=literal_edit
@step plan.edit_step goal=$goal passage=$passage method=$method policy=$policy rule=$lexeme claim=literal_edit
@turn.context turn.context number=2
@span tool.edit_span passage=$passage rule=$lexeme start=0 end=3 original="one" replacement="two"
@result tool.edit_result plan=$step passage=$passage status=changed span=$span text="two example."
@template cnl.template scope=edit status=edit_changed pattern="{text}"
@reply chat.reply source=$result template=$template result=edit_changed text="two example."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=edited_text text="two example." turn=2 reply_id="reply" evidence_id="result"
```
