---
id: "session_export/export-revision-requirements/rebased-unit-retains-original-evidence"
stage: "session_export"
family: "export-revision-requirements"
origin: "independent contract fixture: export-revision-requirements"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@prior session.artifact kind=letter text="Dear Aida,\n\nContext is available on the noticeboard.\nPlease send the amended agenda." turn=4 reply_id="older" evidence_id="older.result" required_count=2
@old.address session.required_unit artifact=$prior role=audience predicate=address argument="Aida" budget=structural text="Dear Aida,\n\n" start=0 end=12 origin_id="template.address" origin_turn=4
@old.intent session.required_unit artifact=$prior role=communicative_intent predicate=request argument="the amended agenda" budget=sentence text="Please send the amended agenda." start=53 end=84 origin_id="template.intent" origin_turn=4
```

## Request

```sop
@segment tool.segment_extract input=$prior
@select tool.select_extract input=$prior input=$span invocation=$segment status=ready
@span tool.source_sentence passage=$prior start=0 end=43 text="Dear Aida,\n\nPlease send the amended agenda."
@selection tool.extract_selection invocation=$select passage=$prior status=extract_found mode=max limit=1 strict_reduction=true span=$span
@result tool.extract_result selection=$selection status=extract_found value="Dear Aida,\n\nPlease send the amended agenda." required_count=2
@copy.address tool.extract_required_unit result=$result requirement=$old.address text="Dear Aida,\n\n" start=0 end=12
@copy.intent tool.extract_required_unit result=$result requirement=$old.intent text="Please send the amended agenda." start=12 end=43
@reply.template cnl.template scope=artifact_revision status=extract_found pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=extract_found text="Dear Aida,\n\nPlease send the amended agenda."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=letter text="Dear Aida,\n\nPlease send the amended agenda." turn=7 reply_id="reply" evidence_id="result" required_count=2
@address session.required_unit artifact=$artifact role=audience predicate=address argument="Aida" budget=structural text="Dear Aida,\n\n" start=0 end=12 origin_id="template.address" origin_turn=4
@intent session.required_unit artifact=$artifact role=communicative_intent predicate=request argument="the amended agenda" budget=sentence text="Please send the amended agenda." start=12 end=43 origin_id="template.intent" origin_turn=4
```
