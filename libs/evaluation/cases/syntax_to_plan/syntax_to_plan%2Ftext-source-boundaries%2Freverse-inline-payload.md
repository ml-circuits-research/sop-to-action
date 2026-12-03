---
id: "syntax_to_plan/text-source-boundaries/reverse-inline-payload"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/reverse-inline-payload"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Reverse" complement=$body
@body syntax.nominal head="map"
@turn.input turn.input text="Reverse the text: Blue map."
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=reverse text="Blue map"
```
