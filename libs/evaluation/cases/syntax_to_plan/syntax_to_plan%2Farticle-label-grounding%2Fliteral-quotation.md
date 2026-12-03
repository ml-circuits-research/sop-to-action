---
id: "syntax_to_plan/article-label-grounding/literal-quotation"
stage: "syntax_to_plan"
family: "article-label-grounding"
origin: "eval/stages/label-cases.mjs#syntax_to_plan/article-label-grounding/literal-quotation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is \"the water cycle\"?"
@question syntax.clause form=interrogative verb="is" subject=$target complement=$wh
@wh syntax.nominal head="What"
@target syntax.nominal dependent="the" dependent="water" head="cycle"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$question relation=description label="the water cycle"
```
