---
id: "tool_execution/article-normalized-key/shared-normalized-key-exceeds-exact-limit"
stage: "tool_execution"
family: "article-normalized-key"
origin: "eval/stages/label-cases.mjs#tool_execution/article-normalized-key/shared-normalized-key-exceeds-exact-limit"
variants: [{"name":"Expected output","mode":"pattern","absent":{"exact.result":["value"]}}]
---

## Context

```sop
@overflow.0 kb.record label="THE  WATER CYCLE" relation=description source=fixture source_id="row:overflow.0" value="One repeated value."
@overflow.1 kb.record label="The Water Cycle" relation=description source=fixture source_id="row:overflow.1" value="One repeated value."
@overflow.2 kb.record label="THE  WATER CYCLE" relation=description source=fixture source_id="row:overflow.2" value="One repeated value."
@overflow.3 kb.record label="The Water Cycle" relation=description source=fixture source_id="row:overflow.3" value="One repeated value."
@overflow.4 kb.record label="THE  WATER CYCLE" relation=description source=fixture source_id="row:overflow.4" value="One repeated value."
@overflow.5 kb.record label="The Water Cycle" relation=description source=fixture source_id="row:overflow.5" value="One repeated value."
@overflow.6 kb.record label="THE  WATER CYCLE" relation=description source=fixture source_id="row:overflow.6" value="One repeated value."
@overflow.7 kb.record label="The Water Cycle" relation=description source=fixture source_id="row:overflow.7" value="One repeated value."
@overflow.8 kb.record label="THE  WATER CYCLE" relation=description source=fixture source_id="row:overflow.8" value="One repeated value."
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
@call.exact tool.lookup input=$exact
@call.candidate tool.lookup input=$candidate
```

## Result

### Variant 1

```sop
@exact.result tool.result step=$exact status=ambiguous label="the water cycle" relation=description evidence=$overflow.0 evidence=$overflow.1 evidence=$overflow.2 evidence=$overflow.3 evidence=$overflow.4 evidence=$overflow.5 evidence=$overflow.6 evidence=$overflow.7
@candidate.result tool.result step=$candidate status=found label="water cycle" relation=description evidence=$record.water value="Freshwater moves through several processes."
@record.water kb.record label="Water cycle" relation=description source=fixture source_id="row:record.water" value="Freshwater moves through several processes."
@overflow.0 kb.record label="THE  WATER CYCLE" relation=description source=fixture source_id="row:overflow.0" value="One repeated value."
@overflow.1 kb.record label="The Water Cycle" relation=description source=fixture source_id="row:overflow.1" value="One repeated value."
@overflow.2 kb.record label="THE  WATER CYCLE" relation=description source=fixture source_id="row:overflow.2" value="One repeated value."
@overflow.3 kb.record label="The Water Cycle" relation=description source=fixture source_id="row:overflow.3" value="One repeated value."
@overflow.4 kb.record label="THE  WATER CYCLE" relation=description source=fixture source_id="row:overflow.4" value="One repeated value."
@overflow.5 kb.record label="The Water Cycle" relation=description source=fixture source_id="row:overflow.5" value="One repeated value."
@overflow.6 kb.record label="THE  WATER CYCLE" relation=description source=fixture source_id="row:overflow.6" value="One repeated value."
@overflow.7 kb.record label="The Water Cycle" relation=description source=fixture source_id="row:overflow.7" value="One repeated value."
```
