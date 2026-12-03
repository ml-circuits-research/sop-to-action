---
id: "syntax_to_plan/description-boundaries/negated-directive"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/negated-directive"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Do not describe nickel."
@request syntax.clause form=imperative verb="describe" complement=$subject auxiliary="do" negation="not"
@subject syntax.nominal head="nickel"
```

## Result

### Variant 1

```sop
# empty
```
