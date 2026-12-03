---
id: "realization/source-excerpt/verified-reply-uses-excerpt-reference"
stage: "realization"
family: "source-excerpt"
origin: "eval/stages/source-excerpt-cases.mjs#realization/source-excerpt/verified-reply-uses-excerpt-reference"
inputOrder: ["turn","clause","object","subject","goal","subject_binding","bound","method.lookup","exact","fallback","alternative","choice","source.exact","lookup.exact","span.first","span.second","excerpt","excerpt.found"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@excerpt.found cnl.template scope=excerpt status=excerpt_found pattern="{text}"
```

## Request

```sop
@turn turn.input text="Write a two-sentence description of the Alder Canal."
@clause syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="description" dependent="a" dependent="two" dependent="sentence"
@subject syntax.nominal head="Canal" dependent="the" dependent="Alder"
@goal plan.artifact_goal artifact=description source=$clause object=$object
@subject_binding plan.description_subject goal=$goal source=$subject label="the Alder Canal"
@bound plan.output_bound goal=$goal source=$object unit=sentence min=2 max=2
@method.lookup plan.method operation=lookup limit=8
@exact plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 bound=$bound subject=$subject_binding label="the Alder Canal"
@fallback plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 bound=$bound subject=$subject_binding label="Alder Canal"
@alternative plan.label_alternative goal=$goal nominal=$subject article="the" label="Alder Canal"
@choice plan.label_choice alternative=$alternative exact=$exact fallback=$fallback
@source.exact kb.record source=fixture source_id="source.exact" relation=description label="the Alder Canal" value="The canal opened in 1842. The lock uses an oak gate. Barges still pass in summer."
@lookup.exact tool.result step=$exact status=found relation=description label="the Alder Canal" value="The canal opened in 1842. The lock uses an oak gate. Barges still pass in summer." evidence=$source.exact
@span.first cnl.source_span source=$source.exact start=0 end=25 text="The canal opened in 1842."
@span.second cnl.source_span source=$source.exact start=26 end=52 text="The lock uses an oak gate."
@excerpt cnl.excerpt_result lookup=$lookup.exact source=$source.exact bound=$bound status=excerpt_found span=$span.first span=$span.second text="The canal opened in 1842. The lock uses an oak gate."
```

## Result

### Variant 1

```sop
@answer chat.reply result=excerpt_found source=$excerpt template=$excerpt.found text="The canal opened in 1842. The lock uses an oak gate."
```
