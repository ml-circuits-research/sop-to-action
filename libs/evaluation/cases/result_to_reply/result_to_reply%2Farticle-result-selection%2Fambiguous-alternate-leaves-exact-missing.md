---
id: "result_to_reply/article-result-selection/ambiguous-alternate-leaves-exact-missing"
stage: "result_to_reply"
family: "article-result-selection"
origin: "eval/stages/label-cases.mjs#result_to_reply/article-result-selection/ambiguous-alternate-leaves-exact-missing"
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
@candidate.result tool.result step=$candidate status=ambiguous label="water cycle" relation=description evidence=$overflow.0 evidence=$overflow.1 evidence=$overflow.2 evidence=$overflow.3 evidence=$overflow.4 evidence=$overflow.5 evidence=$overflow.6 evidence=$overflow.7
@overflow.0 kb.record label="WATER  CYCLE" relation=description source=fixture source_id="row:overflow.0" value="One repeated value."
@overflow.1 kb.record label="water cycle" relation=description source=fixture source_id="row:overflow.1" value="One repeated value."
@overflow.2 kb.record label="WATER  CYCLE" relation=description source=fixture source_id="row:overflow.2" value="One repeated value."
@overflow.3 kb.record label="water cycle" relation=description source=fixture source_id="row:overflow.3" value="One repeated value."
@overflow.4 kb.record label="WATER  CYCLE" relation=description source=fixture source_id="row:overflow.4" value="One repeated value."
@overflow.5 kb.record label="water cycle" relation=description source=fixture source_id="row:overflow.5" value="One repeated value."
@overflow.6 kb.record label="WATER  CYCLE" relation=description source=fixture source_id="row:overflow.6" value="One repeated value."
@overflow.7 kb.record label="water cycle" relation=description source=fixture source_id="row:overflow.7" value="One repeated value."
```

## Result

### Variant 1

```sop
@render cnl.render input=$exact.result input=$template.missing
```
