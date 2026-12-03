---
id: "session_export/export-addresses-current-turn/bounded-paragraph-new-turn"
stage: "session_export"
family: "export-addresses-current-turn"
origin: "independent contract fixture: export-addresses-current-turn"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=19
@clause syntax.clause form=imperative verb="Describe" complement=$noun
@noun syntax.nominal head="lighthouse"
@method plan.method operation=lookup limit=1
@lookup.goal plan.goal source=$clause relation=description label="lighthouse"
@lookup.step plan.step goal=$lookup.goal method=$method operation=lookup limit=1 relation=description label="lighthouse"
@goal plan.artifact_goal source=$clause object=$noun artifact=paragraph
@bound plan.output_bound goal=$goal source=$noun unit=sentence min=1 max=1
```

## Request

```sop
@record kb.record label="lighthouse" relation=description value="Oars creaked while the current carried the ferry. The beacon still operates." source=fixture source_id="source:excerpt"
@lookup tool.result step=$lookup.step status=found relation=description label="lighthouse" value="Oars creaked while the current carried the ferry. The beacon still operates." evidence=$record
@part cnl.source_span source=$record start=0 end=49 text="Oars creaked while the current carried the ferry."
@result cnl.excerpt_result lookup=$lookup source=$record bound=$bound text="Oars creaked while the current carried the ferry." span=$part status=excerpt_found
@reply.template cnl.template scope=excerpt status=excerpt_found pattern="{text}"
@reply chat.reply source=$result template=$reply.template result=excerpt_found text="Oars creaked while the current carried the ferry."
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=paragraph text="Oars creaked while the current carried the ferry." turn=19 reply_id="reply" evidence_id="result"
```
