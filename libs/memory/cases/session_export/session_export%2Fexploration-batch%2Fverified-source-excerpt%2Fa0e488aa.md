---
id: "session_export/exploration-batch/verified-source-excerpt/a0e488aa"
stage: "session_export"
family: "verified-source-excerpt"
origin: "independent contract fixture: export-addresses-current-turn; intervention removes cnl.excerpt_result with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@now turn.context number=19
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
@reply.template cnl.template scope=excerpt status=excerpt_found pattern="{text}"
```

## Checks

### Forbidden

```sop
@unlicensed session.artifact
```
