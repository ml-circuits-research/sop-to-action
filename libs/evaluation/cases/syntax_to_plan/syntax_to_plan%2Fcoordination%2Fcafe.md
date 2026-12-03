---
id: "syntax_to_plan/coordination/cafe"
stage: "syntax_to_plan"
family: "coordination"
origin: "eval/stages/cases.mjs#syntax_to_plan/coordination/cafe"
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
@entity syntax.nominal head="Meridian" dependent="Café"
@person syntax.nominal head="Rivera" dependent="Ada"
@group syntax.coordination conjunct=$entity conjunct=$person conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
