---
id: "syntax_to_plan/text-source-boundaries/spell-a-quoted-payload"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/spell-a-quoted-payload"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Spell" complement=$body modifier="backwards"
@body syntax.nominal head="moss"
@turn.input turn.input text="Spell \"moss-stone\" backwards."
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=reverse text="moss-stone"
```
