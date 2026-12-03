---
id: "session_export/export-rejects-crossed-or-failed-evidence/definition-several-records"
stage: "session_export"
family: "export-rejects-crossed-or-failed-evidence"
origin: "independent contract fixture: export-rejects-crossed-or-failed-evidence"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@clause syntax.clause form=interrogative verb="is" subject=$label
@label syntax.nominal head="mycelium"
@method plan.method operation=lookup limit=1
@goal plan.goal source=$clause relation=kind_definition label="mycelium"
@step plan.step goal=$goal method=$method operation=lookup limit=1 relation=kind_definition label="mycelium"
```

## Request

```sop
@record kb.record label="mycelium" relation=kind_definition value="The network of filaments in a fungus." source=fixture source_id="source:record"
@result tool.result step=$step status=found relation=kind_definition label="mycelium" value="The network of filaments in a fungus." evidence=$record evidence=$record.duplicate
@reply.template cnl.template status=found pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=found text="The network of filaments in a fungus."
@record.duplicate kb.record label="mycelium" relation=kind_definition value="The network of filaments in a fungus." source=fixture source_id="source:second"
```

## Result

### Variant 1

```sop
# empty
```
