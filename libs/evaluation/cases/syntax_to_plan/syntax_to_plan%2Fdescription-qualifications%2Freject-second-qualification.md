---
id: "syntax_to_plan/description-qualifications/reject-second-qualification"
stage: "syntax_to_plan"
family: "description-qualifications"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-qualifications/reject-second-qualification"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe the history of steam engines in Britain."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="history" dependent="the"
@qualifier syntax.nominal head="engines" dependent="steam"
@qualification syntax.relation marker="of" from=$subject to=$qualifier
@where syntax.nominal head="Britain"
@where.link syntax.relation marker="in" from=$subject to=$where
```

## Result

### Variant 1

```sop
# empty
```
