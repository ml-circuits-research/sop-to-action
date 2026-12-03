---
id: "result_to_reply/source-excerpt/duplicate-matching-evidence-does-not-authorize-a-source"
stage: "result_to_reply"
family: "source-excerpt"
origin: "eval/stages/source-excerpt-cases.mjs#result_to_reply/source-excerpt/duplicate-matching-evidence-does-not-authorize-a-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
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
@source.copy kb.record source=fixture source_id="source.copy" relation=description label="the Alder Canal" value="The canal opened in 1842. The lock uses an oak gate. Barges still pass in summer."
@lookup.exact tool.result step=$exact status=found relation=description label="the Alder Canal" value="The canal opened in 1842. The lock uses an oak gate. Barges still pass in summer." evidence=$source.exact evidence=$source.copy
```

## Result

### Variant 1

```sop
@render cnl.render input=$lookup.exact input=$excerpt.invalid
```
