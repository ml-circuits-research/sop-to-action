---
id: "syntax_to_plan/directed-description-ports/creation-with-indefinite"
stage: "syntax_to_plan"
family: "directed-description-ports"
origin: "eval/stages/property-cases.mjs#syntax_to_plan/directed-description-ports/creation-with-indefinite"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Could you define a variable?"
@clause syntax.clause form=interrogative auxiliary="could" verb="define" subject=$actor complement=$term
@actor syntax.nominal head="you"
@term syntax.nominal head="variable" dependent="a"
```

## Result

### Variant 1

```sop
# empty
```
