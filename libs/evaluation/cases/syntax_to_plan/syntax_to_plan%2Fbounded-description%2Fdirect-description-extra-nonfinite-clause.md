---
id: "syntax_to_plan/bounded-description/direct-description-extra-nonfinite-clause"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/direct-description-extra-nonfinite-clause"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Describe Venus in 2 sentences using only one adjective."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="Venus"
@count syntax.relation marker="in" from=$subject to=$quantity
@quantity syntax.nominal dependent="2" head="sentences"
@usage syntax.clause form=nonfinite verb="using" complement=$adjective
@usage.link syntax.relation from=$request to=$usage
@adjective syntax.nominal dependent="only" dependent="one" head="adjective"
```

## Result

### Variant 1

```sop
# empty
```
