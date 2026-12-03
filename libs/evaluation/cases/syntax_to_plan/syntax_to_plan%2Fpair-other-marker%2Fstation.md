---
id: "syntax_to_plan/pair-other-marker/station"
stage: "syntax_to_plan"
family: "pair-other-marker"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-other-marker/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$left
@left syntax.nominal head="Station" dependent="Alder" dependent="Research"
@right syntax.nominal head="Finch" dependent="Jonah"
@marker syntax.relation from=$clause to=$right attachment=ambiguous marker="near"
```

## Result

### Variant 1

```sop
# empty
```
