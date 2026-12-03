---
id: "plan_refinement/bounded-description/definite-alternate-shares-origin-and-bound"
stage: "plan_refinement"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#plan_refinement/bounded-description/definite-alternate-shares-origin-and-bound"
inputOrder: ["request","description","subject","goal","subject_binding","bound","alternate","article.identity","identity.query","identity.result"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@article.identity graph.label_identity_policy namespace="http://www.wikidata.org/entity/" max_chars=256
```

## Request

```sop
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" dependent="two" dependent="sentence" head="description"
@subject syntax.nominal dependent="the" head="Saturn"
@goal plan.artifact_goal source=$request object=$description artifact=description
@subject_binding plan.description_subject goal=$goal source=$subject label="the Saturn"
@bound plan.output_bound goal=$goal source=$description unit=sentence min=2 max=2
@alternate plan.label_alternative goal=$goal nominal=$subject article="the" label="Saturn"
@identity.query graph.label_identity_query input=$article.identity literal="the Saturn" alternate="Saturn"
@identity.result graph.label_identity_result query=$identity.query status=unobserved literal_count=0 alternate_count=0
```

## Result

### Variant 1

```sop
@step plan.step goal=$goal method=$method.lookup operation=lookup label="the Saturn" relation=description limit=8 bound=$bound subject=$subject_binding
@fallback plan.step goal=$goal method=$method.lookup operation=lookup label="Saturn" relation=description limit=8 bound=$bound subject=$subject_binding
@choice plan.label_choice alternative=$alternate exact=$step fallback=$fallback
```
