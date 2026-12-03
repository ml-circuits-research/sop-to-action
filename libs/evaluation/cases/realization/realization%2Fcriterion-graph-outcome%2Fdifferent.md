---
id: "realization/criterion-graph-outcome/different"
stage: "realization"
family: "criterion-graph-outcome"
origin: "eval/stages/cases.mjs#realization/criterion-graph-outcome/different"
inputOrder: ["clause","goal","method.graph.country","left","right","pair","edge.left","edge.left.archive","edge.right","left.result","right.result","comparison","template.criterion_comparison.different","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.criterion_comparison.different cnl.template status=found pattern="The {criterion} is different.\n{left_label}: {left_value}\n{right_label}: {right_value}" scope=criterion_comparison outcome=DIFFERENT
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare"
@goal plan.goal source=$clause label="Alder Crossing" relation=country right_label="Birch Landing" criterion=country
@method.graph.country plan.method operation=graph_lookup limit=8 relation=country predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@left plan.step goal=$goal method=$method.graph.country operation=graph_lookup label="Alder Crossing" relation=country limit=8 predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@right plan.step goal=$goal method=$method.graph.country operation=graph_lookup label="Birch Landing" relation=country limit=8 predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@pair plan.pair goal=$goal left=$left right=$right criterion=country
@edge.left kb.edge subject="http://www.wikidata.org/entity/Q900000001" predicate="http://www.wikidata.org/prop/direct/P17" object="urn:fixture:country:first" source=fixture source_id="fixture:edge.left"
@edge.left.archive kb.edge subject="http://www.wikidata.org/entity/Q900000001" predicate="http://www.wikidata.org/prop/direct/P17" object="urn:fixture:country:first" source=archive source_id="fixture:edge.left.archive"
@edge.right kb.edge subject="http://www.wikidata.org/entity/Q900000002" predicate="http://www.wikidata.org/prop/direct/P17" object="urn:fixture:country:second" source=fixture source_id="fixture:edge.right"
@left.result tool.result status=found step=$left label="Alder Crossing" relation=country evidence=$edge.left evidence=$edge.left.archive value="Cedar Republic" term="urn:fixture:country:first"
@right.result tool.result status=found step=$right label="Birch Landing" relation=country evidence=$edge.right value="Rowan Republic" term="urn:fixture:country:second"
@comparison cnl.comparison status=found pair=$pair left_result=$left.result right_result=$right.result left_label="Alder Crossing" right_label="Birch Landing" left_status=found right_status=found left_value="Cedar Republic" right_value="Rowan Republic" criterion=country outcome=DIFFERENT
@request.render cnl.render input=$comparison input=$template.criterion_comparison.different
```

## Result

### Variant 1

```sop
@expected chat.reply text="The country is different.\nAlder Crossing: Cedar Republic\nBirch Landing: Rowan Republic" result=found source=$comparison template=$template.criterion_comparison.different
```
