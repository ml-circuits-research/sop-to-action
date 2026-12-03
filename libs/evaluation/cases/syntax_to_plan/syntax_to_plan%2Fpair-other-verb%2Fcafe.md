---
id: "syntax_to_plan/pair-other-verb/cafe"
stage: "syntax_to_plan"
family: "pair-other-verb"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-other-verb/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Contrast" complement=$group
@left syntax.nominal head="Meridian" dependent="Café"
@right syntax.nominal head="Rivera" dependent="Ada"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
