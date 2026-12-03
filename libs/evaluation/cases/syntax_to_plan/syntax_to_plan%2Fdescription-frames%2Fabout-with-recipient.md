---
id: "syntax_to_plan/description-frames/about-with-recipient"
stage: "syntax_to_plan"
family: "description-frames"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-frames/about-with-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Tell me about animal migration."
@request syntax.clause form=imperative verb="Tell" complement=$recipient
@recipient syntax.nominal head="me"
@subject syntax.nominal head="migration" dependent="animal"
@about syntax.relation marker="about" from=$request to=$subject
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=description label="animal migration"
```
