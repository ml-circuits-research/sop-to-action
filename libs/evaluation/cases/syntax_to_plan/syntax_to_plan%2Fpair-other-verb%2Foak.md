---
id: "syntax_to_plan/pair-other-verb/oak"
stage: "syntax_to_plan"
family: "pair-other-verb"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-other-verb/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Contrast" complement=$group
@left syntax.nominal head="Oak"
@right syntax.nominal head="Okafor" dependent="Iris"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
