---
id: "session_export/exploration-batch/native-required-unit-evidence/12f40103"
stage: "session_export"
family: "native-required-unit-evidence"
origin: "independent contract fixture: export-addresses-current-turn; intervention removes tool.extract_result with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@now turn.context number=19
@prior session.artifact kind=letter text="Dear Aida,\n\nPlease send the amended agenda.\nA lengthy background detail." turn=4 reply_id="older" evidence_id="older.result" required_count=2
@old.address session.required_unit artifact=$prior role=audience predicate=address argument="Aida" budget=structural text="Dear Aida,\n\n" start=0 end=12 origin_id="template.address" origin_turn=4
@old.intent session.required_unit artifact=$prior role=communicative_intent predicate=request argument="the amended agenda" budget=sentence text="Please send the amended agenda." start=12 end=43 origin_id="template.intent" origin_turn=4
```

## Request

```sop
@segment tool.segment_extract input=$prior
@select tool.select_extract input=$prior input=$span invocation=$segment status=ready
@span tool.source_sentence passage=$prior start=0 end=43 text="Dear Aida,\n\nPlease send the amended agenda."
@selection tool.extract_selection invocation=$select passage=$prior status=extract_found mode=max limit=1 strict_reduction=true span=$span
@reply.template cnl.template scope=artifact_revision status=extract_found pattern="{text}"
```

## Checks

### Forbidden

```sop
@unlicensed session.required_unit
```
