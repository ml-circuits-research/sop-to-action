---
id: "realization/source-excerpt/short-excerpt-refusal-uses-excerpt-reference"
stage: "realization"
family: "source-excerpt"
origin: "eval/stages/source-excerpt-cases.mjs#realization/source-excerpt/short-excerpt-refusal-uses-excerpt-reference"
inputOrder: ["turn","clause","object","subject","goal","subject_binding","bound","method.lookup","exact","fallback","alternative","choice","source.exact","lookup.exact","excerpt","excerpt.short"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@excerpt.short cnl.template scope=excerpt status=excerpt_short pattern="The source has too few complete, distinct sentences for the requested length."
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
@source.exact kb.record source=fixture source_id="source.exact" relation=description label="the Alder Canal" value="The canal crosses the low marsh. The canal crosses the low marsh. A partially recorded note"
@lookup.exact tool.result step=$exact status=found relation=description label="the Alder Canal" value="The canal crosses the low marsh. The canal crosses the low marsh. A partially recorded note" evidence=$source.exact
@excerpt cnl.excerpt_result lookup=$lookup.exact source=$source.exact bound=$bound status=excerpt_short
```

## Result

### Variant 1

```sop
@answer chat.reply result=excerpt_short source=$excerpt template=$excerpt.short text="The source has too few complete, distinct sentences for the requested length."
```
