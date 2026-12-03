---
id: "session_export/delivered-artifact-routes/summary-maximum"
stage: "session_export"
family: "delivered-artifact-routes"
origin: "independent contract fixture: delivered-artifact-routes"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@turn turn.input text="Extract one sentence: The main gate reopened. The rest was extraneous."
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=20 start=22 end=70 text="The main gate reopened. The rest was extraneous."
```

## Request

```sop
@segment tool.segment_extract input=$passage
@select tool.select_extract input=$passage input=$span invocation=$segment status=ready
@span tool.source_sentence passage=$passage start=0 end=23 text="The main gate reopened."
@selection tool.extract_selection invocation=$select passage=$passage status=extract_found mode=max limit=1 span=$span
@result tool.extract_result selection=$selection status=extract_found value="The main gate reopened."
@reply.template cnl.template scope=extract status=extract_found pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=extract_found text="The main gate reopened."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=summary text="The main gate reopened." turn=7 reply_id="reply" evidence_id="result"
```
