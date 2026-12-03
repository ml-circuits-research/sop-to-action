---
id: "syntax_to_plan/pair-with-marker/oak"
stage: "syntax_to_plan"
family: "pair-with-marker"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-with-marker/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="cOmPaRe" complement=$left
@left syntax.nominal head="Oak"
@right syntax.nominal head="Okafor" dependent="Iris"
@marker syntax.relation from=$clause to=$right attachment=ambiguous marker="wItH"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="Oak" relation=description right_label="Iris Okafor"
```
