---
id: "syntax_to_plan/negation/beacon"
stage: "syntax_to_plan"
family: "negation"
origin: "eval/stages/cases.mjs#syntax_to_plan/negation/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity negation="not"
@question syntax.nominal head="What"
@entity syntax.nominal head="7" dependent="Beacon" dependent="No."
```

## Result

### Variant 1

```sop
# empty
```
