---
id: "result_to_reply/source-excerpt/exact-unavailable-suppresses-alternate"
stage: "result_to_reply"
family: "source-excerpt"
origin: "eval/stages/source-excerpt-cases.mjs#result_to_reply/source-excerpt/exact-unavailable-suppresses-alternate"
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
@source.alternate kb.record source=fixture source_id="source.alternate" relation=description label="Alder Canal" value="The canal crosses the low marsh. The towpath extends six miles. The banks flood in winter."
@lookup.exact tool.result step=$exact status=unavailable relation=description label="the Alder Canal"
@lookup.fallback tool.result step=$fallback status=found relation=description label="Alder Canal" value="The canal crosses the low marsh. The towpath extends six miles. The banks flood in winter." evidence=$source.alternate
```

## Result

### Variant 1

```sop
@render cnl.render input=$lookup.exact input=$template.unavailable
```
