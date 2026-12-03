---
id: "syntax_to_plan/text-source-boundaries/repeat-inline-payload-remains-literal"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/repeat-inline-payload-remains-literal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Repeat" complement=$body
@body syntax.nominal head="Walnut"
@turn.input turn.input text="Repeat after me: Walnut, auburn!"
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=repeat text="Walnut, auburn"
```
