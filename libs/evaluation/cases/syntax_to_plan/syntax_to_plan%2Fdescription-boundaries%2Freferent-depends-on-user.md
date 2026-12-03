---
id: "syntax_to_plan/description-boundaries/referent-depends-on-user"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/referent-depends-on-user"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Tell me about my hometown."
@request syntax.clause form=imperative verb="Tell" complement=$recipient
@recipient syntax.nominal head="me"
@subject syntax.nominal head="hometown" dependent="my"
@about syntax.relation marker="about" from=$request to=$subject
```

## Result

### Variant 1

```sop
# empty
```
