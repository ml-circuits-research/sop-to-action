---
id: "syntax_to_plan/pair-other-conjunction/museum"
stage: "syntax_to_plan"
family: "pair-other-conjunction"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-other-conjunction/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="Museum" dependent="River" dependent="History"
@right syntax.nominal head="Price" dependent="Theo"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="or"
```

## Result

### Variant 1

```sop
# empty
```
