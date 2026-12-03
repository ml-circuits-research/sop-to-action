---
id: "plan_refinement/criterion-pair/places"
stage: "plan_refinement"
family: "criterion-pair"
origin: "eval/stages/cases.mjs#plan_refinement/criterion-pair/places"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare"
@goal plan.goal source=$clause label="Alder Crossing" relation=country right_label="Birch Landing" criterion=country
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.graph.country operation=graph_lookup label="Alder Crossing" relation=country limit=8 predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@right plan.step goal=$goal method=$method.graph.country operation=graph_lookup label="Birch Landing" relation=country limit=8 predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@pair plan.pair goal=$goal left=$left right=$right criterion=country
```
