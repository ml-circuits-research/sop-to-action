---
id: "session_export/export-requires-published-reply/bounded-description-foreign-result"
stage: "session_export"
family: "export-requires-published-reply"
origin: "independent contract fixture: export-requires-published-reply"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=7
@clause syntax.clause form=imperative verb="Describe" complement=$noun
@noun syntax.nominal head="lighthouse"
@method plan.method operation=lookup limit=1
@lookup.goal plan.goal source=$clause relation=description label="lighthouse"
@lookup.step plan.step goal=$lookup.goal method=$method operation=lookup limit=1 relation=description label="lighthouse"
@goal plan.artifact_goal source=$clause object=$noun artifact=description
@bound plan.output_bound goal=$goal source=$noun unit=sentence min=1 max=1
```

## Request

```sop
@record kb.record label="lighthouse" relation=description value="The fog lifted by dawn. The beacon still operates." source=fixture source_id="source:excerpt"
@lookup tool.result step=$lookup.step status=found relation=description label="lighthouse" value="The fog lifted by dawn. The beacon still operates." evidence=$record
@part cnl.source_span source=$record start=0 end=23 text="The fog lifted by dawn."
@result cnl.excerpt_result lookup=$lookup source=$record bound=$bound text="The fog lifted by dawn." span=$part status=excerpt_found
@reply.template cnl.template scope=excerpt status=excerpt_found pattern="{text}"
@reply chat.reply template=$reply.template result=excerpt_found text="The fog lifted by dawn." source=$unknown.result
@unknown.result tool.arithmetic_value root=true status=found value="7"
```

## Result

### Variant 1

```sop
# empty
```
