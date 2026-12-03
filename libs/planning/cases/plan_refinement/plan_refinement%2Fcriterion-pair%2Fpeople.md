---
id: "plan_refinement/criterion-pair/people"
stage: "plan_refinement"
family: "criterion-pair"
origin: "eval/stages/cases.mjs#plan_refinement/criterion-pair/people"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare"
@goal plan.goal source=$clause label="Mira Vale" relation=birthplace right_label="Julian Reed" criterion=birthplace
```

## Result

### Variant 1

```sop
@left plan.step goal=$goal method=$method.graph.birthplace operation=graph_lookup label="Mira Vale" relation=birthplace limit=8 predicate="http://www.wikidata.org/prop/direct/P19" subject_namespace="http://www.wikidata.org/entity/"
@right plan.step goal=$goal method=$method.graph.birthplace operation=graph_lookup label="Julian Reed" relation=birthplace limit=8 predicate="http://www.wikidata.org/prop/direct/P19" subject_namespace="http://www.wikidata.org/entity/"
@pair plan.pair goal=$goal left=$left right=$right criterion=birthplace
```
