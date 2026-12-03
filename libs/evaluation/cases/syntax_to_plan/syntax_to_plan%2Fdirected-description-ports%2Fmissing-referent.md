---
id: "syntax_to_plan/directed-description-ports/missing-referent"
stage: "syntax_to_plan"
family: "directed-description-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-description-ports/missing-referent"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Could you define it?"
@clause syntax.clause form=interrogative auxiliary="could" verb="define" subject=$actor complement=$term
@actor syntax.nominal head="you"
@term syntax.nominal head="it"
```

## Result

### Variant 1

```sop
# empty
```
