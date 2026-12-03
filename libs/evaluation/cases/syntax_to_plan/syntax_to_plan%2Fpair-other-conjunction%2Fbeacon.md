---
id: "syntax_to_plan/pair-other-conjunction/beacon"
stage: "syntax_to_plan"
family: "pair-other-conjunction"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-other-conjunction/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="7" dependent="Beacon" dependent="No."
@right syntax.nominal head="Chen" dependent="Avery"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="or"
```

## Result

### Variant 1

```sop
# empty
```
