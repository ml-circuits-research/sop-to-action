---
id: "syntax_to_plan/coordination/beacon"
stage: "syntax_to_plan"
family: "coordination"
origin: "eval/stages/cases.mjs#syntax_to_plan/coordination/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$group
@question syntax.nominal head="What"
@entity syntax.nominal head="7" dependent="Beacon" dependent="No."
@person syntax.nominal head="Chen" dependent="Avery"
@group syntax.coordination conjunct=$entity conjunct=$person conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
