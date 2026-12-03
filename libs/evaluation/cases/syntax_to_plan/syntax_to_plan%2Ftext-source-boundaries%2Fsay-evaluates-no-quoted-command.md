---
id: "syntax_to_plan/text-source-boundaries/say-evaluates-no-quoted-command"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/say-evaluates-no-quoted-command"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Say" complement=$body
@body syntax.nominal head="What"
@turn.input turn.input text="Say “What is 14 + 19?”"
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=repeat text="What is 14 + 19?"
```
