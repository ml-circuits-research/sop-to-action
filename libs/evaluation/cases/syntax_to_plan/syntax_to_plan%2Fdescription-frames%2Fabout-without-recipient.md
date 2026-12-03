---
id: "syntax_to_plan/description-frames/about-without-recipient"
stage: "syntax_to_plan"
family: "description-frames"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-frames/about-without-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Talk about tidal flats."
@request syntax.clause form=imperative verb="Talk"
@subject syntax.nominal head="flats" dependent="tidal"
@about syntax.relation marker="about" from=$request to=$subject
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=description label="tidal flats"
```
