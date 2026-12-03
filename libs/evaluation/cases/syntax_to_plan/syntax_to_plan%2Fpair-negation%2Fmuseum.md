---
id: "syntax_to_plan/pair-negation/museum"
stage: "syntax_to_plan"
family: "pair-negation"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-negation/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group negation="not"
@left syntax.nominal head="Museum" dependent="River" dependent="History"
@right syntax.nominal head="Price" dependent="Theo"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
