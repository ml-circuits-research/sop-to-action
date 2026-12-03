---
id: "result_to_reply/article-result-selection/retain-unavailable-exact-result"
stage: "result_to_reply"
family: "article-result-selection"
origin: "eval/stages/label-cases.mjs#result_to_reply/article-result-selection/retain-unavailable-exact-result"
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
@exact.result tool.result step=$exact status=unavailable label="the water cycle" relation=description
@candidate.result tool.result step=$candidate status=unavailable label="water cycle" relation=description
```

## Result

### Variant 1

```sop
@render cnl.render input=$exact.result input=$template.unavailable
```
