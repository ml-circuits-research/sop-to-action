---
id: "syntax_to_plan/historical-witness/elliptical-property-retains-relation-and-new-entity"
stage: "syntax_to_plan"
family: "historical-witness"
origin: "authored historical witness boundary case"
resultPolicy: "constraints"
variants: []
---

## Context

```sop
@topic session.focus kind=property relation=capital attribute="capital" entity="Portugal" turn=6 result_id="portugal-capital"
@kept session.history_view source_turn=6 current_turn=10 input=$topic
```

## Request

```sop
@turn turn.input text="And Belgium?"
@ask syntax.clause form=fragment discourse="And" complement=$entity
@entity syntax.nominal head="Belgium"
@context turn.context number=10
```

## Result

### Required

```sop
@wanted plan.goal source=$ask context=$topic property_source=$topic relation=capital label="Belgium"
```

### Forbidden

```sop
@wrong plan.goal source=$ask relation=description
```
