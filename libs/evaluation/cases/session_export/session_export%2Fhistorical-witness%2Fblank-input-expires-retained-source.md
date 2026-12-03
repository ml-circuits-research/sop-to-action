---
id: "session_export/historical-witness/blank-input-expires-retained-source"
stage: "session_export"
family: "historical-witness"
origin: "authored historical witness boundary case"
resultPolicy: "constraints"
variants: []
---

## Context

```sop
@context turn.context number=10
@turn turn.input text="  "
```

## Request

```sop
@template cnl.template status=unsupported pattern="No input."
@reply chat.reply text="No input." result=unsupported source=$turn template=$template
```

## Result

### Required

```sop
@boundary session.history_boundary turn=10 source_id="turn"
```
