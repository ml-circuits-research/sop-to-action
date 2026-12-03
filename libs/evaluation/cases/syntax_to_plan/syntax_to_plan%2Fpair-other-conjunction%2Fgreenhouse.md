---
id: "syntax_to_plan/pair-other-conjunction/greenhouse"
stage: "syntax_to_plan"
family: "pair-other-conjunction"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-other-conjunction/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="Greenhouse" dependent="East-Side"
@right syntax.nominal head="Lloyd" dependent="Samira"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="or"
```

## Result

### Variant 1

```sop
# empty
```
