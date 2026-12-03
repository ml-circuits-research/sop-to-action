---
id: "syntax_to_plan/coordination/oak"
stage: "syntax_to_plan"
family: "coordination"
origin: "eval/stages/cases.mjs#syntax_to_plan/coordination/oak"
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
@entity syntax.nominal head="Oak"
@person syntax.nominal head="Okafor" dependent="Iris"
@group syntax.coordination conjunct=$entity conjunct=$person conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
