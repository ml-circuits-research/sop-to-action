---
id: "result_to_reply/article-result-selection/multiple-matching-evidence-rows-leave-exact-missing"
stage: "result_to_reply"
family: "article-result-selection"
origin: "eval/stages/label-cases.mjs#result_to_reply/article-result-selection/multiple-matching-evidence-rows-leave-exact-missing"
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
@exact.result tool.result step=$exact status=missing label="the water cycle" relation=description
@candidate.result tool.result step=$candidate status=found label="water cycle" relation=description evidence=$record.water evidence=$record.copy value="Freshwater moves through several processes."
@record.water kb.record label="Water cycle" relation=description source=fixture source_id="row:record.water" value="Freshwater moves through several processes."
@record.copy kb.record label="WATER CYCLE" relation=description source=fixture source_id="row:record.copy" value="Freshwater moves through several processes."
```

## Result

### Variant 1

```sop
@render cnl.render input=$exact.result input=$template.missing
```
