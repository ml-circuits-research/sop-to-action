---
id: "plan_to_tool/criterion-pair/places"
stage: "plan_to_tool"
family: "criterion-pair"
origin: "eval/stages/cases.mjs#plan_to_tool/criterion-pair/places"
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
@method.graph.country plan.method operation=graph_lookup limit=8 relation=country predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@left plan.step goal=$goal method=$method.graph.country operation=graph_lookup label="Alder Crossing" relation=country limit=8 predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@right plan.step goal=$goal method=$method.graph.country operation=graph_lookup label="Birch Landing" relation=country limit=8 predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@pair plan.pair goal=$goal left=$left right=$right criterion=country
```

## Result

### Variant 1

```sop
@expected.left tool.graph_lookup input=$left
@expected.right tool.graph_lookup input=$right
```
