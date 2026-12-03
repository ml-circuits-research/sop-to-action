---
id: "syntax_to_plan/coordination/museum"
stage: "syntax_to_plan"
family: "coordination"
origin: "eval/stages/cases.mjs#syntax_to_plan/coordination/museum"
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
@entity syntax.nominal head="Museum" dependent="River" dependent="History"
@person syntax.nominal head="Price" dependent="Theo"
@group syntax.coordination conjunct=$entity conjunct=$person conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
