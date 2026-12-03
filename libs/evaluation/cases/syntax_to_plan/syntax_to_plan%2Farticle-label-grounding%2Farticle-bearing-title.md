---
id: "syntax_to_plan/article-label-grounding/article-bearing-title"
stage: "syntax_to_plan"
family: "article-label-grounding"
origin: "eval/stages/label-cases.mjs#syntax_to_plan/article-label-grounding/article-bearing-title"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Who are The Who?"
@question syntax.clause form=interrogative verb="are" subject=$target complement=$wh
@wh syntax.nominal head="Who"
@target syntax.nominal dependent="The" head="Who"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$question relation=description label="The Who"
```
