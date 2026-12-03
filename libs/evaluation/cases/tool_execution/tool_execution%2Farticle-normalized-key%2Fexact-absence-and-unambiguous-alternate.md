---
id: "tool_execution/article-normalized-key/exact-absence-and-unambiguous-alternate"
stage: "tool_execution"
family: "article-normalized-key"
origin: "eval/stages/label-cases.mjs#tool_execution/article-normalized-key/exact-absence-and-unambiguous-alternate"
variants: [{"name":"Expected output","mode":"pattern","absent":{"exact.result":["evidence","value"]}}]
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
@call.exact tool.lookup input=$exact
@call.candidate tool.lookup input=$candidate
```

## Result

### Variant 1

```sop
@exact.result tool.result step=$exact status=missing label="the water cycle" relation=description
@candidate.result tool.result step=$candidate status=found label="water cycle" relation=description evidence=$record.water value="Freshwater moves through several processes."
@record.water kb.record label="Water cycle" relation=description source=fixture source_id="row:record.water" value="Freshwater moves through several processes."
```
