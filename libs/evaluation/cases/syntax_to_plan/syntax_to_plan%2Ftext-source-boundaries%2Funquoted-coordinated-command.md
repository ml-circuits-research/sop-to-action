---
id: "syntax_to_plan/text-source-boundaries/unquoted-coordinated-command"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/text-source-boundaries/unquoted-coordinated-command"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@say syntax.clause form=imperative verb="Repeat" complement=$body
@body syntax.nominal head="literal"
@turn.input turn.input text="Repeat: quiet and write a poem."
@other syntax.clause form=imperative verb="Write"
@joint syntax.coordination conjunction="and" conjunct=$say conjunct=$other
```

## Result

### Variant 1

```sop
# empty
```
