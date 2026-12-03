---
id: "session_export/export-addresses-current-turn/definition-new-turn"
stage: "session_export"
family: "export-addresses-current-turn"
origin: "independent contract fixture: export-addresses-current-turn"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=19
@clause syntax.clause form=interrogative verb="is" subject=$label
@label syntax.nominal head="mycelium"
@method plan.method operation=lookup limit=1
@goal plan.goal source=$clause relation=kind_definition label="mycelium"
@step plan.step goal=$goal method=$method operation=lookup limit=1 relation=kind_definition label="mycelium"
```

## Request

```sop
@record kb.record label="mycelium" relation=kind_definition value="The network of filaments in a fungus." source=fixture source_id="source:record"
@result tool.result step=$step status=found relation=kind_definition evidence=$record label="mycelium" value="The network of filaments in a fungus."
@reply.template cnl.template status=found pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=found text="The network of filaments in a fungus."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=definition text="The network of filaments in a fungus." turn=19 reply_id="reply" evidence_id="result"
```
