---
id: "syntax_to_plan/pair-other-marker/library"
stage: "syntax_to_plan"
family: "pair-other-marker"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-other-marker/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$left
@left syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
@right syntax.nominal head="Vale" dependent="Nora"
@marker syntax.relation from=$clause to=$right attachment=ambiguous marker="near"
```

## Result

### Variant 1

```sop
# empty
```
