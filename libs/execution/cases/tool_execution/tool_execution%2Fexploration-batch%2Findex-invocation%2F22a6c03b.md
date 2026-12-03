---
id: "tool_execution/exploration-batch/index-invocation/22a6c03b"
stage: "tool_execution"
family: "index-invocation"
origin: "eval/stages/label-cases.mjs#tool_execution/article-normalized-key/exact-absence-and-unambiguous-alternate; intervention removes tool.lookup with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@record.water kb.record label="Water cycle" relation=description source=fixture source_id="row:record.water" value="Freshwater moves through several processes."
```

## Request

```sop
@question syntax.clause form=interrogative verb="is" subject=$target complement=$wh
@wh syntax.nominal head="What"
@target syntax.nominal dependent="the" dependent="water" head="cycle"
@goal plan.goal source=$question relation=description label="the water cycle"
@alternative plan.label_alternative goal=$goal nominal=$target article="the" label="water cycle"
@method.lookup plan.method operation=lookup limit=8
@exact plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 label="the water cycle"
@candidate plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 label="water cycle"
@choice plan.label_choice alternative=$alternative exact=$exact fallback=$candidate
```

## Checks

### Forbidden

```sop
@unlicensed tool.result
```
