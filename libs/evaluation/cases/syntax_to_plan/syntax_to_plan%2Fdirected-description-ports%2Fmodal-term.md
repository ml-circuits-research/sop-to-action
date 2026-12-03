---
id: "syntax_to_plan/directed-description-ports/modal-term"
stage: "syntax_to_plan"
family: "directed-description-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-description-ports/modal-term"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Could you define osmosis?"
@clause syntax.clause form=interrogative auxiliary="could" verb="define" subject=$actor complement=$term
@actor syntax.nominal head="you"
@term syntax.nominal head="osmosis"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause relation=kind_definition label="osmosis"
```
