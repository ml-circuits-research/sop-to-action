---
id: "tool_execution/criterion-graph-evidence/different"
stage: "tool_execution"
family: "criterion-graph-evidence"
origin: "eval/stages/cases.mjs#tool_execution/criterion-graph-evidence/different"
variants: [{"name":"Expected output","mode":"pattern","absent":{}}]
---

## Context

```sop
@label.left kb.label term="http://www.wikidata.org/entity/Q900000001" text="Alder Crossing" source=fixture source_id="fixture:label.left" preferred=false
@label.right kb.label term="http://www.wikidata.org/entity/Q900000002" text="Birch Landing" source=fixture source_id="fixture:label.right" preferred=false
@label.first kb.label term="urn:fixture:country:first" text="Cedar Republic" source=fixture source_id="fixture:label.first" preferred=true
@label.first.alias kb.label term="urn:fixture:country:first" text="Cedar" source=fixture source_id="fixture:label.first.alias" preferred=false
@label.second kb.label term="urn:fixture:country:second" text="Rowan Republic" source=fixture source_id="fixture:label.second" preferred=true
@edge.left kb.edge subject="http://www.wikidata.org/entity/Q900000001" predicate="http://www.wikidata.org/prop/direct/P17" object="urn:fixture:country:first" source=fixture source_id="fixture:edge.left"
@edge.left.archive kb.edge subject="http://www.wikidata.org/entity/Q900000001" predicate="http://www.wikidata.org/prop/direct/P17" object="urn:fixture:country:first" source=archive source_id="fixture:edge.left.archive"
@edge.right kb.edge subject="http://www.wikidata.org/entity/Q900000002" predicate="http://www.wikidata.org/prop/direct/P17" object="urn:fixture:country:second" source=fixture source_id="fixture:edge.right"
@edge.decoy kb.edge subject="http://www.wikidata.org/entity/Q900000002" predicate="http://www.wikidata.org/prop/direct/P19" object="urn:fixture:country:first" source=fixture source_id="fixture:edge.decoy"
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare"
@goal plan.goal source=$clause label="Alder Crossing" relation=country right_label="Birch Landing" criterion=country
@method.graph.country plan.method operation=graph_lookup limit=8 relation=country predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@left plan.step goal=$goal method=$method.graph.country operation=graph_lookup label="Alder Crossing" relation=country limit=8 predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@right plan.step goal=$goal method=$method.graph.country operation=graph_lookup label="Birch Landing" relation=country limit=8 predicate="http://www.wikidata.org/prop/direct/P17" subject_namespace="http://www.wikidata.org/entity/"
@pair plan.pair goal=$goal left=$left right=$right criterion=country
@request.right tool.graph_lookup input=$right
@request.left tool.graph_lookup input=$left
```

## Result

### Variant 1

```sop
@edge.left kb.edge subject="http://www.wikidata.org/entity/Q900000001" predicate="http://www.wikidata.org/prop/direct/P17" object="urn:fixture:country:first" source=fixture source_id="fixture:edge.left"
@edge.left.archive kb.edge subject="http://www.wikidata.org/entity/Q900000001" predicate="http://www.wikidata.org/prop/direct/P17" object="urn:fixture:country:first" source=archive source_id="fixture:edge.left.archive"
@edge.right kb.edge subject="http://www.wikidata.org/entity/Q900000002" predicate="http://www.wikidata.org/prop/direct/P17" object="urn:fixture:country:second" source=fixture source_id="fixture:edge.right"
@left.result tool.result status=found step=$left label="Alder Crossing" relation=country evidence=$edge.left evidence=$edge.left.archive value="Cedar Republic" term="urn:fixture:country:first"
@right.result tool.result status=found step=$right label="Birch Landing" relation=country evidence=$edge.right value="Rowan Republic" term="urn:fixture:country:second"
```
