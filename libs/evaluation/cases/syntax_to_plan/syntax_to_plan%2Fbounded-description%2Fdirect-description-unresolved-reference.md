---
id: "syntax_to_plan/bounded-description/direct-description-unresolved-reference"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/direct-description-unresolved-reference"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Describe those in 2 sentences."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="those"
@count syntax.relation marker="in" from=$request to=$quantity
@quantity syntax.nominal dependent="2" head="sentences"
```

## Result

### Variant 1

```sop
# empty
```
