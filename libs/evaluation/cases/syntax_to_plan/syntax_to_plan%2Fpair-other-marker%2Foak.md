---
id: "syntax_to_plan/pair-other-marker/oak"
stage: "syntax_to_plan"
family: "pair-other-marker"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-other-marker/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$left
@left syntax.nominal head="Oak"
@right syntax.nominal head="Okafor" dependent="Iris"
@marker syntax.relation from=$clause to=$right attachment=ambiguous marker="near"
```

## Result

### Variant 1

```sop
# empty
```
