---
id: "session_export/export-requires-published-reply/description-foreign-result"
stage: "session_export"
family: "export-requires-published-reply"
origin: "independent contract fixture: export-requires-published-reply"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@clause syntax.clause form=interrogative verb="is" subject=$label
@label syntax.nominal head="Café Meridian"
@method plan.method operation=lookup limit=1
@goal plan.goal source=$clause relation=description label="Café Meridian"
@step plan.step goal=$goal method=$method operation=lookup limit=1 relation=description label="café meridian"
```

## Request

```sop
@record kb.record label="Café Meridian" relation=description value="Café Meridian serves “house blend” coffee. ☕" source=fixture source_id="source:record"
@result tool.result step=$step status=found relation=description evidence=$record label="Café Meridian" value="Café Meridian serves “house blend” coffee. ☕"
@reply.template cnl.template status=found pattern="{text}"
@reply chat.reply template=$reply.template result=found text="Café Meridian serves “house blend” coffee. ☕" source=$unknown.result
@unknown.result tool.arithmetic_value root=true status=found value="7"
```

## Result

### Variant 1

```sop
# empty
```
