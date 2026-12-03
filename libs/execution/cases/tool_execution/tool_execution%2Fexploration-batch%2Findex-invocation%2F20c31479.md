---
id: "tool_execution/exploration-batch/index-invocation/20c31479"
stage: "tool_execution"
family: "index-invocation"
origin: "eval/stages/cases.mjs#tool_execution/conflicting-values/beacon; intervention removes tool.lookup with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@record.b kb.record label="Beacon No. 7" relation=coordinates value="The survey was inconclusive." source=archive source_id="fixture:record.b"
@record.a kb.record label="Beacon No. 7" relation=coordinates value="The beacon marks the eastern channel." source=fixture source_id="fixture:record.a"
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause label="Beacon No. 7" relation=coordinates
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Beacon No. 7" relation=coordinates limit=8
```

## Checks

### Forbidden

```sop
@unlicensed tool.result
```
