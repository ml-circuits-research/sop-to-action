---
id: "session_export/export-addresses-current-turn/summary-exact-new-turn"
stage: "session_export"
family: "export-addresses-current-turn"
origin: "independent contract fixture: export-addresses-current-turn"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=19
@turn turn.input text="Extract one sentence: One crane remained. The rest was extraneous."
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=20 start=22 end=66 text="One crane remained. The rest was extraneous."
```

## Request

```sop
@segment tool.segment_extract input=$passage
@select tool.select_extract input=$passage input=$span invocation=$segment status=ready
@span tool.source_sentence passage=$passage start=0 end=19 text="One crane remained."
@selection tool.extract_selection invocation=$select passage=$passage status=extract_found mode=exact limit=1 span=$span
@result tool.extract_result selection=$selection status=extract_found value="One crane remained."
@reply.template cnl.template scope=extract status=extract_found pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=extract_found text="One crane remained."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=summary text="One crane remained." turn=19 reply_id="reply" evidence_id="result"
```
