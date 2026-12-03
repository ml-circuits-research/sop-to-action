---
id: "syntax_to_plan/bounded-description/direct-description-nonexact-bound"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/direct-description-nonexact-bound"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Describe Ganymede in at least two sentences."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="Ganymede"
@count syntax.relation marker="in" from=$subject to=$quantity
@quantity syntax.nominal dependent="at" dependent="least" dependent="two" head="sentences"
```

## Result

### Variant 1

```sop
# empty
```
