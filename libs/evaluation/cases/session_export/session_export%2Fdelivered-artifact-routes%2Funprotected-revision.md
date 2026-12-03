---
id: "session_export/delivered-artifact-routes/unprotected-revision"
stage: "session_export"
family: "delivered-artifact-routes"
origin: "independent contract fixture: delivered-artifact-routes"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@prior session.artifact kind=note text="The previous note still applies. This part can go." turn=4 reply_id="older" evidence_id="older.result"
```

## Request

```sop
@segment tool.segment_extract input=$prior
@select tool.select_extract input=$prior input=$span invocation=$segment status=ready
@span tool.source_sentence passage=$prior start=0 end=32 text="The previous note still applies."
@selection tool.extract_selection invocation=$select passage=$prior status=extract_found mode=exact limit=1 strict_reduction=true span=$span
@result tool.extract_result selection=$selection status=extract_found value="The previous note still applies."
@reply.template cnl.template scope=artifact_revision status=extract_found pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=extract_found text="The previous note still applies."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=note text="The previous note still applies." turn=7 reply_id="reply" evidence_id="result"
```
