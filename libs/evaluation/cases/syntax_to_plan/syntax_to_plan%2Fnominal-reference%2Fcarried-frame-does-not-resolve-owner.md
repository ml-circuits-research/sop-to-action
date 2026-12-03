---
id: "syntax_to_plan/nominal-reference/carried-frame-does-not-resolve-owner"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/carried-frame-does-not-resolve-owner"
inputOrder: ["turn","clause","question","property","owner","of","carried"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@carried session.focus turn=1 kind=property relation=capital attribute="capital" entity="Belgium"
```

## Request

```sop
@turn turn.input text="What is the capital of that country?"
@clause syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@property syntax.nominal head="capital" dependent="the"
@owner syntax.nominal head="country" dependent="that"
@of syntax.relation from=$property to=$owner marker="of"
```

## Result

### Variant 1

```sop
# empty
```
