---
id: "syntax_to_plan/description-qualifications/unaccounted-constituent-cannot-use-surface-sequence"
stage: "syntax_to_plan"
family: "description-qualifications"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-qualifications/unaccounted-constituent-cannot-use-surface-sequence"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Tell me about the origins of the Silk Road."
@request syntax.clause form=imperative verb="Tell" complement=$recipient
@recipient syntax.nominal head="me"
@subject syntax.nominal head="origins" dependent="the"
@about syntax.relation marker="about" from=$request to=$subject
@qualifier syntax.nominal head="Road" dependent="the" dependent="Silk"
@qualification syntax.relation marker="of" from=$subject to=$qualifier
```

## Result

### Variant 1

```sop
# empty
```
