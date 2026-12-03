---
id: "syntax_to_plan/pair-negation/oak"
stage: "syntax_to_plan"
family: "pair-negation"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-negation/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group negation="not"
@left syntax.nominal head="Oak"
@right syntax.nominal head="Okafor" dependent="Iris"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
# empty
```
