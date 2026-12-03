---
id: "result_to_reply/article-result-selection/retain-exact-success"
stage: "result_to_reply"
family: "article-result-selection"
origin: "eval/stages/label-cases.mjs#result_to_reply/article-result-selection/retain-exact-success"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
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
@exact.result tool.result step=$exact status=found label="the water cycle" relation=description evidence=$record.literal value="Exact title description."
@record.literal kb.record label="The Water Cycle" relation=description source=fixture source_id="row:record.literal" value="Exact title description."
@candidate.result tool.result step=$candidate status=found label="water cycle" relation=description evidence=$record.water value="Freshwater moves through several processes."
@record.water kb.record label="Water cycle" relation=description source=fixture source_id="row:record.water" value="Freshwater moves through several processes."
```

## Result

### Variant 1

```sop
@render cnl.render input=$exact.result input=$template.value
```
