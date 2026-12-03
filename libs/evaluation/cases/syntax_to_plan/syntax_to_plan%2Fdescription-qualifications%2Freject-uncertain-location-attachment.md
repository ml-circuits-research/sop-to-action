---
id: "syntax_to_plan/description-qualifications/reject-uncertain-location-attachment"
stage: "syntax_to_plan"
family: "description-qualifications"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-qualifications/reject-uncertain-location-attachment"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe coral bleaching in shallow waters."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="bleaching" dependent="coral"
@location syntax.nominal head="waters" dependent="shallow"
@location.link syntax.relation marker="in" from=$subject to=$location
```

## Result

### Variant 1

```sop
# empty
```
