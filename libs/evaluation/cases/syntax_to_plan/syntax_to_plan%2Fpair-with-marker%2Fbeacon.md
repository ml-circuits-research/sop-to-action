---
id: "syntax_to_plan/pair-with-marker/beacon"
stage: "syntax_to_plan"
family: "pair-with-marker"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-with-marker/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="cOmPaRe" complement=$left
@left syntax.nominal head="7" dependent="Beacon" dependent="No."
@right syntax.nominal head="Chen" dependent="Avery"
@marker syntax.relation from=$clause to=$right attachment=ambiguous marker="wItH"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="Beacon No. 7" relation=description right_label="Avery Chen"
```
