---
id: "syntax_to_plan/pair-other-conjunction/library"
stage: "syntax_to_plan"
family: "pair-other-conjunction"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-other-conjunction/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
@right syntax.nominal head="Vale" dependent="Nora"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="or"
```

## Result

### Variant 1

```sop
# empty
```
