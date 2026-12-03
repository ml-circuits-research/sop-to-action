---
id: "session_export/export-requires-published-reply/summary-exact-foreign-result"
stage: "session_export"
family: "export-requires-published-reply"
origin: "independent contract fixture: export-requires-published-reply"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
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
@reply chat.reply template=$reply.template result=extract_found text="One crane remained." source=$unknown.result
@unknown.result tool.arithmetic_value root=true status=found value="7"
```

## Result

### Variant 1

```sop
# empty
```
