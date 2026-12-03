---
id: "session_export/export-addresses-current-turn/description-new-turn"
stage: "session_export"
family: "export-addresses-current-turn"
origin: "independent contract fixture: export-addresses-current-turn"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=19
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
@reply chat.reply source=$result template=$reply.template result=found text="Café Meridian serves “house blend” coffee. ☕"
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=description text="Café Meridian serves “house blend” coffee. ☕" turn=19 reply_id="reply" evidence_id="result"
```
