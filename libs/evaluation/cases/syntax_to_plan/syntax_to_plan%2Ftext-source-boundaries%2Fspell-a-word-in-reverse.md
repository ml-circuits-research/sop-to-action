---
id: "syntax_to_plan/text-source-boundaries/spell-a-word-in-reverse"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/spell-a-word-in-reverse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Spell" complement=$body modifier="backwards"
@body syntax.nominal head="clover"
@turn.input turn.input text="Spell clover backwards."
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=reverse text="clover"
```
