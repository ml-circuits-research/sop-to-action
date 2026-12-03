---
id: "syntax_to_plan/multiple-clauses/beacon"
stage: "syntax_to_plan"
family: "multiple-clauses"
origin: "eval/stages/cases.mjs#syntax_to_plan/multiple-clauses/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
@question syntax.nominal head="What"
@entity syntax.nominal head="7" dependent="Beacon" dependent="No."
@second syntax.clause form=imperative verb="Wait"
```

## Result

### Variant 1

```sop
# empty
```
